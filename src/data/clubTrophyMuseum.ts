import {
  CareerState,
  ChampionSquadMember,
  Club,
  ClubTrophyExhibit,
  CompetitionSeasonState,
  FormationId,
  PlayerPosition,
  TrophyTier,
} from '../types/football';
import {
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS,
  COMPETITIONS_BY_ID,
} from './brazilianFootball';
import { buildChampionSquadSnapshot } from './careerUtils';
import {
  CLUB_HISTORICAL_TITLES,
  findEraSquadForYear,
  hydrateEraSquad,
} from './historicalTrophiesCatalog';

interface CuratedPlayerSeed {
  number: number;
  name: string;
  position: PlayerPosition;
  isStarter?: boolean;
  roleTag?: string;
  goals?: number;
  assists?: number;
  avgRating?: number;
}

interface CuratedTrophySeed {
  id: string;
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
  players: CuratedPlayerSeed[];
}

const STATE_FEDERATION_SHORT: Record<string, string> = {
  SP: 'Paulistão',
  RJ: 'Cariocão',
  MG: 'Campeonato Mineiro',
  RS: 'Gauchão',
  PR: 'Paranaense',
  SC: 'Catarinense',
  BA: 'Baianão',
  PE: 'Pernambucano',
  CE: 'Cearense',
  GO: 'Goianão',
  PA: 'Parazão',
  AM: 'Barezão',
  AL: 'Alagoano',
  RN: 'Potiguar',
  PB: 'Paraibano',
  MA: 'Maranhense',
  SE: 'Sergipano',
  PI: 'Piauiense',
  ES: 'Capixaba',
  MT: 'Mato-Grossense',
  MS: 'Sul-Mato-Grossense',
  DF: 'Candangão',
  TO: 'Tocantinense',
  AC: 'Acreano',
  RO: 'Rondoniense',
  RR: 'Roraimense',
  AP: 'Amapaense',
};

const COACH_FIRST = [
  'Antônio', 'Carlos', 'Eduardo', 'Fernando', 'Gilson', 'Hélio', 'João', 'Léo',
  'Marcelo', 'Nelsinho', 'Paulo', 'Renato', 'Roberto', 'Sérgio', 'Vagner', 'Zé',
];
const COACH_LAST = [
  'Almeida', 'Batista', 'Cardoso', 'Cavalcanti', 'Duarte', 'Ferreira', 'Gomes',
  'Lopes', 'Mendes', 'Oliveira', 'Pereira', 'Ribeiro', 'Santana', 'Silva', 'Teixeira', 'Vieira',
];

const ERA_FIRST = [
  'Ademir', 'Alex', 'Anderson', 'André', 'Bruno', 'Caio', 'Cláudio', 'Daniel',
  'Diego', 'Douglas', 'Edson', 'Eduardo', 'Emerson', 'Everton', 'Fábio', 'Felipe',
  'Flávio', 'Gabriel', 'Gilberto', 'Guilherme', 'Gustavo', 'Henrique', 'Igor', 'Jean',
  'Júlio', 'Leandro', 'Leonardo', 'Lucas', 'Lúcio', 'Luiz', 'Marcelo', 'Márcio',
  'Marcos', 'Matheus', 'Maurício', 'Murilo', 'Neto', 'Paulo', 'Pedro', 'Rafael',
  'Renan', 'Ricardo', 'Rodrigo', 'Rogério', 'Ronaldo', 'Sérgio', 'Thiago', 'Vinícius',
];
const ERA_LAST = [
  'Alencar', 'Almeida', 'Alves', 'Andrade', 'Araújo', 'Barbosa', 'Barros', 'Batista',
  'Borges', 'Campos', 'Cardoso', 'Carvalho', 'Castro', 'Cavalcanti', 'Costa', 'Couto',
  'Dias', 'Duarte', 'Farias', 'Fernandes', 'Ferreira', 'Fonseca', 'Freitas', 'Gomes',
  'Lima', 'Lopes', 'Machado', 'Martins', 'Mendes', 'Monteiro', 'Moraes', 'Moura',
  'Nascimento', 'Nogueira', 'Nunes', 'Oliveira', 'Pereira', 'Pinto', 'Ramos', 'Rezende',
  'Ribeiro', 'Rocha', 'Rodrigues', 'Santana', 'Santos', 'Silva', 'Souza', 'Teixeira',
];

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pSeed(
  number: number,
  name: string,
  position: PlayerPosition,
  opts?: { isStarter?: boolean; roleTag?: string; goals?: number; assists?: number; avgRating?: number }
): CuratedPlayerSeed {
  return {
    number,
    name,
    position,
    isStarter: opts?.isStarter ?? true,
    roleTag: opts?.roleTag,
    goals: opts?.goals,
    assists: opts?.assists,
    avgRating: opts?.avgRating,
  };
}

const CURATED_CLUB_TROPHIES: Record<string, CuratedTrophySeed[]> = {
  flamengo: [
    {
      id: 'fla-mundial-1981',
      competitionName: 'Copa Intercontinental (Mundial)',
      shortCompetition: 'Mundial 1981',
      year: 1981,
      tier: 'mundial',
      coachName: 'Paulo César Carpegiani',
      formation: '4-3-3',
      decisiveScore: 'Flamengo 3 x 0 Liverpool',
      decisiveVenue: 'Estádio Nacional de Tóquio, Japão',
      campaignRecord: 'Final Única · 3 GP · 0 GC',
      historicalNote:
        'Atuação histórica em Tóquio com show de Zico, dois gols de Nunes e um de Adílio ainda no primeiro tempo diante do campeão europeu.',
      players: [
        pSeed(1, 'Raul Plassmann', 'GOL', { roleTag: 'Goleiro Campeão', avgRating: 8.3 }),
        pSeed(2, 'Leandro', 'LD', { assists: 1, avgRating: 8.5 }),
        pSeed(3, 'Marinho', 'ZAG', { avgRating: 8.1 }),
        pSeed(4, 'Mozer', 'ZAG', { avgRating: 8.4 }),
        pSeed(5, 'Júnior', 'LE', { roleTag: 'Capitão de Ala', assists: 1, avgRating: 8.8 }),
        pSeed(6, 'Andrade', 'VOL', { avgRating: 8.4 }),
        pSeed(8, 'Adílio', 'MEI', { goals: 1, avgRating: 8.7 }),
        pSeed(10, 'Zico', 'MEI', { roleTag: 'Craque da Final · Capitão', assists: 2, avgRating: 9.6 }),
        pSeed(7, 'Tita', 'ATA', { avgRating: 8.2 }),
        pSeed(11, 'Lico', 'ATA', { avgRating: 8.1 }),
        pSeed(9, 'Nunes', 'ATA', { roleTag: 'Artilheiro da Final', goals: 2, avgRating: 9.2 }),
      ],
    },
    {
      id: 'fla-lib-2019',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2019',
      year: 2019,
      tier: 'continental',
      coachName: 'Jorge Jesus',
      formation: '4-2-3-1',
      decisiveScore: 'Flamengo 2 x 1 River Plate',
      decisiveVenue: 'Estádio Monumental de Lima, Peru',
      campaignRecord: '8V · 3E · 2D · 24 GP · 10 GC',
      historicalNote:
        'Virada histórica nos minutos finais em Lima com dois gols de Gabriel Barbosa aos 44 e 47 do segundo tempo, encerrando 38 anos de espera.',
      players: [
        pSeed(1, 'Diego Alves', 'GOL', { roleTag: 'Paredão', avgRating: 7.9 }),
        pSeed(13, 'Rafinha', 'LD', { assists: 3, avgRating: 7.8 }),
        pSeed(3, 'Rodrigo Caio', 'ZAG', { goals: 1, avgRating: 8.0 }),
        pSeed(24, 'Pablo Marí', 'ZAG', { goals: 1, avgRating: 7.8 }),
        pSeed(16, 'Filipe Luís', 'LE', { assists: 2, avgRating: 7.9 }),
        pSeed(5, 'Willian Arão', 'VOL', { goals: 2, avgRating: 7.7 }),
        pSeed(8, 'Gerson', 'VOL', { assists: 3, avgRating: 8.2 }),
        pSeed(7, 'Éverton Ribeiro', 'MEI', { roleTag: 'Capitão', goals: 2, assists: 5, avgRating: 8.1 }),
        pSeed(14, 'Giorgian De Arrascaeta', 'MEI', { goals: 3, assists: 6, avgRating: 8.6 }),
        pSeed(27, 'Bruno Henrique', 'ATA', { roleTag: 'Rei da América', goals: 5, assists: 5, avgRating: 8.8 }),
        pSeed(9, 'Gabriel Barbosa', 'ATA', { roleTag: 'Artilheiro · Herói de Lima', goals: 9, assists: 2, avgRating: 9.1 }),
        pSeed(10, 'Diego Ribas', 'MEI', { isStarter: false, roleTag: 'Entrou na Final', assists: 2, avgRating: 7.5 }),
        pSeed(19, 'Reinier', 'MEI', { isStarter: false, goals: 1, avgRating: 7.3 }),
      ],
    },
    {
      id: 'fla-lib-2022',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2022',
      year: 2022,
      tier: 'continental',
      coachName: 'Dorival Júnior',
      formation: '4-4-2',
      decisiveScore: 'Flamengo 1 x 0 Athletico-PR',
      decisiveVenue: 'Estádio Monumental de Guayaquil, Equador',
      campaignRecord: '12V · 1E · 0D · 33 GP · 8 GC (Invicto)',
      historicalNote:
        'Campanha invicta impecável coroada em Guayaquil com gol de Gabigol após cruzamento milimétrico de Rodinei e Éverton Ribeiro.',
      players: [
        pSeed(20, 'Santos', 'GOL', { avgRating: 7.8 }),
        pSeed(22, 'Rodinei', 'LD', { assists: 4, avgRating: 7.9 }),
        pSeed(23, 'David Luiz', 'ZAG', { avgRating: 7.7 }),
        pSeed(4, 'Léo Pereira', 'ZAG', { avgRating: 7.8 }),
        pSeed(16, 'Filipe Luís', 'LE', { avgRating: 7.7 }),
        pSeed(8, 'Thiago Maia', 'VOL', { avgRating: 7.6 }),
        pSeed(35, 'João Gomes', 'VOL', { avgRating: 8.0 }),
        pSeed(7, 'Éverton Ribeiro', 'MEI', { roleTag: 'Capitão', goals: 2, assists: 4, avgRating: 8.1 }),
        pSeed(14, 'Giorgian De Arrascaeta', 'MEI', { goals: 3, assists: 5, avgRating: 8.4 }),
        pSeed(9, 'Gabriel Barbosa', 'ATA', { goals: 6, assists: 2, avgRating: 8.5 }),
        pSeed(21, 'Pedro', 'ATA', { roleTag: 'Artilheiro · Craque', goals: 12, assists: 3, avgRating: 9.0 }),
        pSeed(6, 'Ayrton Lucas', 'LE', { isStarter: false, assists: 2, avgRating: 7.5 }),
      ],
    },
    {
      id: 'fla-br-2020',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2020',
      year: 2020,
      tier: 'nacional',
      coachName: 'Rogério Ceni',
      formation: '4-2-3-1',
      decisiveScore: 'Título na 38ª Rodada (71 pontos)',
      decisiveVenue: 'Morumbi / Maracanã',
      campaignRecord: '21V · 8E · 9D · 68 GP · 48 GC',
      historicalNote:
        'Bicampeonato consecutivo garantido em reta final eletrizante com virada sobre o Internacional no Maracanã.',
      players: [
        pSeed(45, 'Hugo Souza', 'GOL', { avgRating: 7.5 }),
        pSeed(44, 'Mauricio Isla', 'LD', { assists: 4, avgRating: 7.4 }),
        pSeed(3, 'Rodrigo Caio', 'ZAG', { avgRating: 7.7 }),
        pSeed(5, 'Willian Arão', 'ZAG', { goals: 2, avgRating: 7.8 }),
        pSeed(16, 'Filipe Luís', 'LE', { assists: 3, avgRating: 7.8 }),
        pSeed(8, 'Gerson', 'VOL', { goals: 4, assists: 6, avgRating: 8.3 }),
        pSeed(10, 'Diego Ribas', 'VOL', { roleTag: 'Capitão', goals: 2, avgRating: 7.6 }),
        pSeed(7, 'Éverton Ribeiro', 'MEI', { goals: 7, assists: 6, avgRating: 7.9 }),
        pSeed(14, 'Giorgian De Arrascaeta', 'MEI', { goals: 8, assists: 9, avgRating: 8.4 }),
        pSeed(27, 'Bruno Henrique', 'ATA', { goals: 9, assists: 7, avgRating: 8.1 }),
        pSeed(9, 'Gabriel Barbosa', 'ATA', { roleTag: 'Artilheiro', goals: 14, assists: 3, avgRating: 8.5 }),
        pSeed(21, 'Pedro', 'ATA', { isStarter: false, goals: 13, avgRating: 8.2 }),
      ],
    },
    {
      id: 'fla-cdb-2024',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 2024',
      year: 2024,
      tier: 'nacional',
      coachName: 'Filipe Luís',
      formation: '4-2-3-1',
      decisiveScore: 'Flamengo 4 x 1 Atlético-MG (agregado)',
      decisiveVenue: 'Arena MRV, Belo Horizonte',
      campaignRecord: '8V · 1E · 1D · 14 GP · 4 GC',
      historicalNote:
        'Pentacampeonato nacional com vitória segura no Maracanã e triunfo histórico na Arena MRV sob comando de Filipe Luís.',
      players: [
        pSeed(1, 'Agustín Rossi', 'GOL', { avgRating: 7.9 }),
        pSeed(43, 'Wesley', 'LD', { assists: 2, avgRating: 8.1 }),
        pSeed(3, 'Léo Ortiz', 'ZAG', { goals: 1, avgRating: 8.2 }),
        pSeed(4, 'Léo Pereira', 'ZAG', { avgRating: 7.9 }),
        pSeed(26, 'Alex Sandro', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Erick Pulgar', 'VOL', { avgRating: 7.8 }),
        pSeed(8, 'Gerson', 'VOL', { roleTag: 'Capitão · Craque', goals: 2, assists: 3, avgRating: 8.6 }),
        pSeed(14, 'Giorgian De Arrascaeta', 'MEI', { goals: 2, assists: 4, avgRating: 8.3 }),
        pSeed(30, 'Michael', 'ATA', { goals: 2, avgRating: 7.7 }),
        pSeed(50, 'Gonzalo Plata', 'ATA', { goals: 1, avgRating: 8.0 }),
        pSeed(99, 'Gabriel Barbosa', 'ATA', { roleTag: 'Decisivo na Final', goals: 2, avgRating: 8.4 }),
      ],
    },
  ],

  palmeiras: [
    {
      id: 'pal-copario-1951',
      competitionName: 'Copa Rio Internacional (Mundial)',
      shortCompetition: 'Copa Rio 1951',
      year: 1951,
      tier: 'mundial',
      coachName: 'Ventura Cambón',
      formation: '4-3-3',
      decisiveScore: 'Palmeiras 3 x 2 Juventus (agregado)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '4V · 2E · 1D · 11 GP · 8 GC',
      historicalNote:
        'Primeiro título intercontinental de clubes no Maracanã lotado, imortalizado pelos gols de Rodrigues e Liminha diante da Juventus.',
      players: [
        pSeed(1, 'Fábio Crippa', 'GOL', { avgRating: 8.2 }),
        pSeed(2, 'Salvador', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Juvenal', 'ZAG', { avgRating: 8.1 }),
        pSeed(4, 'Waldemar Fiúme', 'ZAG', { roleTag: 'Capitão', avgRating: 8.5 }),
        pSeed(6, 'Dema', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Túlio', 'VOL', { avgRating: 8.1 }),
        pSeed(8, 'Luiz Villa', 'MEI', { avgRating: 8.2 }),
        pSeed(10, 'Jair Rosa Pinto', 'MEI', { roleTag: 'Maestro', goals: 2, assists: 4, avgRating: 8.9 }),
        pSeed(7, 'Ponce de León', 'ATA', { goals: 2, avgRating: 8.3 }),
        pSeed(11, 'Rodrigues', 'ATA', { goals: 4, avgRating: 8.8 }),
        pSeed(9, 'Liminha', 'ATA', { roleTag: 'Herói da Final', goals: 5, avgRating: 9.0 }),
      ],
    },
    {
      id: 'pal-lib-1999',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 1999',
      year: 1999,
      tier: 'continental',
      coachName: 'Luiz Felipe Scolari',
      formation: '4-4-2',
      decisiveScore: 'Palmeiras 2 x 1 Deportivo Cali (4-3 pên.)',
      decisiveVenue: 'Estádio Palestra Itália, São Paulo',
      campaignRecord: '6V · 2E · 4D · 21 GP · 14 GC',
      historicalNote:
        'Primeira Libertadores alviverde com atuações épicas de São Marcos no gol, Alex na armação e Evair decisivo na cobrança final.',
      players: [
        pSeed(12, 'Marcos', 'GOL', { roleTag: 'São Marcos · Craque', avgRating: 9.2 }),
        pSeed(2, 'Francisco Arce', 'LD', { goals: 2, assists: 5, avgRating: 8.4 }),
        pSeed(3, 'Júnior Baiano', 'ZAG', { goals: 3, avgRating: 8.0 }),
        pSeed(4, 'Roque Júnior', 'ZAG', { avgRating: 8.1 }),
        pSeed(6, 'Júnior', 'LE', { goals: 2, assists: 3, avgRating: 8.2 }),
        pSeed(8, 'César Sampaio', 'VOL', { roleTag: 'Capitão', goals: 2, avgRating: 8.4 }),
        pSeed(5, 'Rogério', 'VOL', { avgRating: 7.9 }),
        pSeed(10, 'Alex', 'MEI', { goals: 4, assists: 6, avgRating: 8.8 }),
        pSeed(11, 'Zinho', 'MEI', { goals: 2, assists: 4, avgRating: 8.3 }),
        pSeed(7, 'Paulo Nunes', 'ATA', { goals: 4, assists: 3, avgRating: 8.5 }),
        pSeed(9, 'Oséas', 'ATA', { goals: 4, avgRating: 8.3 }),
        pSeed(18, 'Evair', 'ATA', { isStarter: false, roleTag: 'Gol da Final', goals: 3, avgRating: 8.4 }),
      ],
    },
    {
      id: 'pal-lib-2021',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2021',
      year: 2021,
      tier: 'continental',
      coachName: 'Abel Ferreira',
      formation: '4-2-3-1',
      decisiveScore: 'Palmeiras 2 x 1 Flamengo',
      decisiveVenue: 'Estádio Centenário, Montevidéu',
      campaignRecord: '9V · 3E · 1D · 29 GP · 10 GC',
      historicalNote:
        'Tricampeonato continental em Montevidéu com Raphael Veiga abrindo o placar e Deyverson marcando na prorrogação.',
      players: [
        pSeed(21, 'Weverton', 'GOL', { avgRating: 8.2 }),
        pSeed(2, 'Marcos Rocha', 'LD', { assists: 3, avgRating: 7.8 }),
        pSeed(15, 'Gustavo Gómez', 'ZAG', { roleTag: 'Capitão', goals: 2, avgRating: 8.5 }),
        pSeed(13, 'Luan', 'ZAG', { avgRating: 7.9 }),
        pSeed(22, 'Joaquín Piquerez', 'LE', { avgRating: 7.9 }),
        pSeed(28, 'Danilo', 'VOL', { goals: 1, avgRating: 8.3 }),
        pSeed(8, 'Zé Rafael', 'VOL', { goals: 2, avgRating: 8.0 }),
        pSeed(23, 'Raphael Veiga', 'MEI', { roleTag: 'Craque da Final', goals: 5, assists: 3, avgRating: 8.7 }),
        pSeed(14, 'Gustavo Scarpa', 'MEI', { goals: 2, assists: 4, avgRating: 8.0 }),
        pSeed(43, 'Dudu', 'ATA', { goals: 2, assists: 4, avgRating: 8.3 }),
        pSeed(7, 'Rony', 'ATA', { roleTag: 'Artilheiro', goals: 6, assists: 2, avgRating: 8.4 }),
        pSeed(9, 'Deyverson', 'ATA', { isStarter: false, roleTag: 'Gol do Título', goals: 2, avgRating: 8.1 }),
      ],
    },
    {
      id: 'pal-br-2023',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2023',
      year: 2023,
      tier: 'nacional',
      coachName: 'Abel Ferreira',
      formation: '3-5-2',
      decisiveScore: 'Virada Histórica · 70 Pontos',
      decisiveVenue: 'Allianz Parque / Mineirão',
      campaignRecord: '20V · 10E · 8D · 64 GP · 33 GC',
      historicalNote:
        'Dodecampeonato nacional marcado pela arrancada épica no segundo turno liderada por Endrick, Veiga e Gustavo Gómez.',
      players: [
        pSeed(21, 'Weverton', 'GOL', { avgRating: 7.9 }),
        pSeed(2, 'Marcos Rocha', 'ZAG', { avgRating: 7.7 }),
        pSeed(15, 'Gustavo Gómez', 'ZAG', { roleTag: 'Capitão', goals: 2, avgRating: 8.1 }),
        pSeed(26, 'Murilo', 'ZAG', { goals: 3, avgRating: 8.0 }),
        pSeed(12, 'Mayke', 'LD', { assists: 6, avgRating: 7.9 }),
        pSeed(22, 'Joaquín Piquerez', 'LE', { goals: 3, assists: 5, avgRating: 8.1 }),
        pSeed(8, 'Zé Rafael', 'VOL', { goals: 3, avgRating: 8.0 }),
        pSeed(27, 'Richard Ríos', 'VOL', { goals: 2, avgRating: 7.8 }),
        pSeed(23, 'Raphael Veiga', 'MEI', { goals: 9, assists: 7, avgRating: 8.5 }),
        pSeed(10, 'Rony', 'ATA', { goals: 5, avgRating: 7.7 }),
        pSeed(9, 'Endrick', 'ATA', { roleTag: 'Estrela da Arrancada', goals: 11, avgRating: 8.7 }),
      ],
    },
  ],

  saopaulo: [
    {
      id: 'sao-mundial-1992',
      competitionName: 'Copa Intercontinental (Mundial)',
      shortCompetition: 'Mundial 1992',
      year: 1992,
      tier: 'mundial',
      coachName: 'Telê Santana',
      formation: '4-4-2',
      decisiveScore: 'São Paulo 2 x 1 Barcelona',
      decisiveVenue: 'Estádio Nacional de Tóquio, Japão',
      campaignRecord: 'Final Única · 2 GP · 1 GC',
      historicalNote:
        'O esquadrão de Telê Santana encantou o mundo virando sobre o Dream Team de Cruyff com dois gols históricos de Raí.',
      players: [
        pSeed(1, 'Zetti', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Vítor', 'LD', { avgRating: 8.0 }),
        pSeed(3, 'Adílson', 'ZAG', { avgRating: 8.1 }),
        pSeed(4, 'Ronaldão', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Ronaldo Luís', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Pintado', 'VOL', { avgRating: 8.3 }),
        pSeed(8, 'Toninho Cerezo', 'VOL', { avgRating: 8.6 }),
        pSeed(10, 'Raí', 'MEI', { roleTag: 'Capitão · Craque da Final', goals: 2, avgRating: 9.5 }),
        pSeed(11, 'Cafu', 'MEI', { assists: 1, avgRating: 8.7 }),
        pSeed(7, 'Müller', 'ATA', { assists: 1, avgRating: 8.6 }),
        pSeed(9, 'Palhinha', 'ATA', { avgRating: 8.3 }),
      ],
    },
    {
      id: 'sao-mundial-2005',
      competitionName: 'Copa do Mundo de Clubes FIFA',
      shortCompetition: 'Mundial 2005',
      year: 2005,
      tier: 'mundial',
      coachName: 'Paulo Autuori',
      formation: '3-5-2',
      decisiveScore: 'São Paulo 1 x 0 Liverpool',
      decisiveVenue: 'Estádio Internacional de Yokohama, Japão',
      campaignRecord: '2V · 0E · 0D · 4 GP · 2 GC',
      historicalNote:
        'Tricampeonato mundial conquistado em Yokohama com atuação monumental de Rogério Ceni e gol histórico de Mineiro.',
      players: [
        pSeed(1, 'Rogério Ceni', 'GOL', { roleTag: 'Capitão · Bola de Ouro', goals: 1, avgRating: 9.6 }),
        pSeed(3, 'Fabão', 'ZAG', { avgRating: 8.3 }),
        pSeed(5, 'Diego Lugano', 'ZAG', { avgRating: 8.8 }),
        pSeed(4, 'Edcarlos', 'ZAG', { avgRating: 8.1 }),
        pSeed(2, 'Cicinho', 'LD', { assists: 1, avgRating: 8.4 }),
        pSeed(6, 'Júnior', 'LE', { avgRating: 8.1 }),
        pSeed(7, 'Mineiro', 'VOL', { roleTag: 'Gol do Título', goals: 1, avgRating: 8.9 }),
        pSeed(8, 'Josué', 'VOL', { avgRating: 8.5 }),
        pSeed(10, 'Danilo', 'MEI', { assists: 1, avgRating: 8.4 }),
        pSeed(11, 'Amoroso', 'ATA', { goals: 2, avgRating: 8.7 }),
        pSeed(14, 'Aloísio Chulapa', 'ATA', { assists: 1, avgRating: 8.4 }),
      ],
    },
    {
      id: 'sao-br-2008',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2008',
      year: 2008,
      tier: 'nacional',
      coachName: 'Muricy Ramalho',
      formation: '3-5-2',
      decisiveScore: 'Goiás 0 x 1 São Paulo (75 Pontos)',
      decisiveVenue: 'Bezerrão, Gama',
      campaignRecord: '21V · 12E · 5D · 66 GP · 36 GC',
      historicalNote:
        'Hexacampeonato e inédito tricampeonato consecutivo dos pontos corridos com defesa sólida e meio-campo dominante.',
      players: [
        pSeed(1, 'Rogério Ceni', 'GOL', { roleTag: 'Capitão', goals: 4, avgRating: 8.5 }),
        pSeed(3, 'André Dias', 'ZAG', { goals: 3, avgRating: 8.1 }),
        pSeed(5, 'Miranda', 'ZAG', { avgRating: 8.4 }),
        pSeed(13, 'Rodrigo', 'ZAG', { avgRating: 7.9 }),
        pSeed(2, 'Zé Luís', 'LD', { avgRating: 7.7 }),
        pSeed(6, 'Jorge Wagner', 'LE', { goals: 4, assists: 10, avgRating: 8.3 }),
        pSeed(8, 'Jean', 'VOL', { goals: 2, avgRating: 7.9 }),
        pSeed(15, 'Hernanes', 'MEI', { roleTag: 'Craque do Brasileirão', goals: 4, assists: 6, avgRating: 8.6 }),
        pSeed(10, 'Hugo', 'MEI', { goals: 14, assists: 5, avgRating: 8.3 }),
        pSeed(17, 'Borges', 'ATA', { roleTag: 'Artilheiro', goals: 16, avgRating: 8.4 }),
        pSeed(25, 'Dagoberto', 'ATA', { goals: 6, assists: 5, avgRating: 8.0 }),
      ],
    },
    {
      id: 'sao-cdb-2023',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 2023',
      year: 2023,
      tier: 'nacional',
      coachName: 'Dorival Júnior',
      formation: '4-2-3-1',
      decisiveScore: 'São Paulo 2 x 1 Flamengo (agregado)',
      decisiveVenue: 'Estádio do Morumbi, São Paulo',
      campaignRecord: '6V · 3E · 1D · 13 GP · 5 GC',
      historicalNote:
        'Título inédito conquistado diante do Maracanã e confirmado no Morumbi com gol decisivo de Calleri e bomba de Rodrigo Nestor.',
      players: [
        pSeed(23, 'Rafael', 'GOL', { avgRating: 8.1 }),
        pSeed(13, 'Rafinha', 'LD', { roleTag: 'Capitão', avgRating: 8.0 }),
        pSeed(5, 'Robert Arboleda', 'ZAG', { avgRating: 8.2 }),
        pSeed(35, 'Lucas Beraldo', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Caio Paulista', 'LE', { avgRating: 7.8 }),
        pSeed(29, 'Pablo Maia', 'VOL', { avgRating: 8.0 }),
        pSeed(25, 'Alisson', 'VOL', { avgRating: 7.9 }),
        pSeed(11, 'Rodrigo Nestor', 'MEI', { roleTag: 'Gol do Título', goals: 2, assists: 3, avgRating: 8.4 }),
        pSeed(7, 'Lucas Moura', 'MEI', { goals: 2, assists: 2, avgRating: 8.4 }),
        pSeed(10, 'Luciano', 'ATA', { goals: 2, avgRating: 7.9 }),
        pSeed(9, 'Jonathan Calleri', 'ATA', { roleTag: 'Herói do Maracanã', goals: 3, avgRating: 8.5 }),
      ],
    },
  ],

  santos: [
    {
      id: 'san-mundial-1962',
      competitionName: 'Copa Intercontinental (Mundial)',
      shortCompetition: 'Mundial 1962',
      year: 1962,
      tier: 'mundial',
      coachName: 'Lula',
      formation: '4-3-3',
      decisiveScore: 'Santos 5 x 2 Benfica (Lisboa)',
      decisiveVenue: 'Estádio da Luz, Lisboa, Portugal',
      campaignRecord: '2V · 0E · 0D · 8 GP · 4 GC',
      historicalNote:
        'Maior exibição de Pelé em finais intercontinentais, marcando três gols em Lisboa para dar ao Santos o primeiro título mundial.',
      players: [
        pSeed(1, 'Gilmar', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Lima', 'LD', { avgRating: 8.2 }),
        pSeed(3, 'Mauro Ramos', 'ZAG', { roleTag: 'Capitão', avgRating: 8.5 }),
        pSeed(4, 'Calvet', 'ZAG', { avgRating: 8.1 }),
        pSeed(6, 'Dalmo', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Zito', 'VOL', { avgRating: 8.7 }),
        pSeed(8, 'Mengálvio', 'MEI', { avgRating: 8.4 }),
        pSeed(10, 'Pelé', 'ATA', { roleTag: 'Rei do Futebol · Hat-Trick', goals: 5, assists: 2, avgRating: 9.9 }),
        pSeed(7, 'Dorval', 'ATA', { assists: 2, avgRating: 8.5 }),
        pSeed(9, 'Coutinho', 'ATA', { goals: 2, avgRating: 8.8 }),
        pSeed(11, 'Pepe', 'ATA', { goals: 1, assists: 2, avgRating: 8.7 }),
      ],
    },
    {
      id: 'san-br-2002',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2002',
      year: 2002,
      tier: 'nacional',
      coachName: 'Émerson Leão',
      formation: '4-4-2',
      decisiveScore: 'Santos 3 x 2 Corinthians (5 x 2 agr.)',
      decisiveVenue: 'Estádio do Morumbi, São Paulo',
      campaignRecord: '16V · 6E · 9D · 59 GP · 41 GC',
      historicalNote:
        'A geração dos Meninos da Vila encantou o Brasil com as pedaladas de Robinho e a classe de Diego Ribas.',
      players: [
        pSeed(1, 'Fábio Costa', 'GOL', { avgRating: 8.0 }),
        pSeed(2, 'Maurinho', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'André Luís', 'ZAG', { avgRating: 7.8 }),
        pSeed(4, 'Alex', 'ZAG', { goals: 3, avgRating: 8.3 }),
        pSeed(6, 'Léo', 'LE', { goals: 3, assists: 4, avgRating: 8.2 }),
        pSeed(5, 'Paulo Almeida', 'VOL', { avgRating: 7.8 }),
        pSeed(8, 'Renato', 'VOL', { goals: 2, assists: 5, avgRating: 8.3 }),
        pSeed(11, 'Elano', 'MEI', { goals: 8, assists: 6, avgRating: 8.4 }),
        pSeed(10, 'Diego', 'MEI', { roleTag: 'Maestro', goals: 8, assists: 8, avgRating: 8.7 }),
        pSeed(7, 'Robinho', 'ATA', { roleTag: 'Craque da Final', goals: 10, assists: 7, avgRating: 9.0 }),
        pSeed(9, 'Alberto', 'ATA', { roleTag: 'Artilheiro', goals: 12, avgRating: 8.2 }),
      ],
    },
    {
      id: 'san-lib-2011',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2011',
      year: 2011,
      tier: 'continental',
      coachName: 'Muricy Ramalho',
      formation: '4-4-2',
      decisiveScore: 'Santos 2 x 1 Peñarol',
      decisiveVenue: 'Estádio do Pacaembu, São Paulo',
      campaignRecord: '7V · 6E · 1D · 20 GP · 13 GC',
      historicalNote:
        'Tricampeonato da Libertadores quase meio século após Pelé, conduzido por Neymar Jr. e Paulo Henrique Ganso no Pacaembu.',
      players: [
        pSeed(1, 'Rafael Cabral', 'GOL', { avgRating: 8.1 }),
        pSeed(4, 'Danilo', 'LD', { roleTag: 'Gol na Final', goals: 4, avgRating: 8.4 }),
        pSeed(2, 'Edu Dracena', 'ZAG', { roleTag: 'Capitão', avgRating: 8.2 }),
        pSeed(6, 'Durval', 'ZAG', { avgRating: 8.0 }),
        pSeed(3, 'Léo', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Arouca', 'VOL', { avgRating: 8.2 }),
        pSeed(15, 'Adriano', 'VOL', { avgRating: 7.8 }),
        pSeed(8, 'Elano', 'MEI', { goals: 5, assists: 4, avgRating: 8.3 }),
        pSeed(10, 'Paulo Henrique Ganso', 'MEI', { goals: 1, assists: 7, avgRating: 8.6 }),
        pSeed(11, 'Neymar', 'ATA', { roleTag: 'Craque da América', goals: 6, assists: 4, avgRating: 9.2 }),
        pSeed(9, 'Zé Eduardo', 'ATA', { goals: 2, avgRating: 7.8 }),
      ],
    },
  ],

  corinthians: [
    {
      id: 'cor-mundial-2000',
      competitionName: 'Mundial de Clubes da FIFA',
      shortCompetition: 'Mundial FIFA 2000',
      year: 2000,
      tier: 'mundial',
      coachName: 'Oswaldo de Oliveira',
      formation: '4-4-2',
      decisiveScore: 'Corinthians 0 x 0 Vasco (4-3 pên.)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '2V · 2E · 0D · 6 GP · 2 GC (Invicto)',
      historicalNote:
        'Primeiro campeão mundial da FIFA no Maracanã com pênalti defendido por Dida e meio-campo lendário formado por Rincón e Vampeta.',
      players: [
        pSeed(1, 'Dida', 'GOL', { roleTag: 'Herói dos Pênaltis', avgRating: 8.9 }),
        pSeed(2, 'Índio', 'LD', { avgRating: 7.8 }),
        pSeed(3, 'Adílson', 'ZAG', { avgRating: 7.9 }),
        pSeed(16, 'Fábio Luciano', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Kléber', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Vampeta', 'VOL', { avgRating: 8.3 }),
        pSeed(8, 'Freddy Rincón', 'VOL', { roleTag: 'Capitão', avgRating: 8.6 }),
        pSeed(7, 'Marcelinho Carioca', 'MEI', { goals: 1, assists: 3, avgRating: 8.5 }),
        pSeed(11, 'Ricardinho', 'MEI', { assists: 2, avgRating: 8.3 }),
        pSeed(10, 'Edílson', 'ATA', { roleTag: 'Bola de Ouro', goals: 2, avgRating: 8.9 }),
        pSeed(9, 'Luizão', 'ATA', { goals: 1, avgRating: 8.1 }),
      ],
    },
    {
      id: 'cor-lib-2012',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2012',
      year: 2012,
      tier: 'continental',
      coachName: 'Tite',
      formation: '4-2-3-1',
      decisiveScore: 'Corinthians 2 x 0 Boca Juniors',
      decisiveVenue: 'Estádio do Pacaembu, São Paulo',
      campaignRecord: '8V · 6E · 0D · 22 GP · 4 GC (Invicto)',
      historicalNote:
        'Campanha invicta legendária com apenas quatro gols sofridos em 14 jogos e dois gols de Emerson Sheik na final do Pacaembu.',
      players: [
        pSeed(24, 'Cássio', 'GOL', { roleTag: 'Muralha', avgRating: 8.8 }),
        pSeed(2, 'Alessandro', 'LD', { roleTag: 'Capitão', avgRating: 8.0 }),
        pSeed(3, 'Chicão', 'ZAG', { goals: 1, avgRating: 8.2 }),
        pSeed(4, 'Leandro Castán', 'ZAG', { avgRating: 8.3 }),
        pSeed(6, 'Fábio Santos', 'LE', { goals: 1, avgRating: 8.0 }),
        pSeed(5, 'Ralf', 'VOL', { avgRating: 8.4 }),
        pSeed(8, 'Paulinho', 'VOL', { goals: 3, avgRating: 8.6 }),
        pSeed(20, 'Danilo', 'MEI', { goals: 4, assists: 3, avgRating: 8.5 }),
        pSeed(12, 'Alex', 'MEI', { goals: 1, assists: 4, avgRating: 8.1 }),
        pSeed(7, 'Jorge Henrique', 'ATA', { goals: 3, avgRating: 8.0 }),
        pSeed(11, 'Emerson Sheik', 'ATA', { roleTag: 'Herói da Final · Artilheiro', goals: 5, assists: 3, avgRating: 9.0 }),
      ],
    },
    {
      id: 'cor-mundial-2012',
      competitionName: 'Copa do Mundo de Clubes FIFA',
      shortCompetition: 'Mundial 2012',
      year: 2012,
      tier: 'mundial',
      coachName: 'Tite',
      formation: '4-2-3-1',
      decisiveScore: 'Corinthians 1 x 0 Chelsea',
      decisiveVenue: 'Estádio Internacional de Yokohama, Japão',
      campaignRecord: '2V · 0E · 0D · 2 GP · 0 GC',
      historicalNote:
        'Invasão alvinegra no Japão coroada por gol de cabeça de Paolo Guerrero e defesas milagrosas de Cássio contra o Chelsea.',
      players: [
        pSeed(12, 'Cássio', 'GOL', { roleTag: 'Bola de Ouro FIFA', avgRating: 9.5 }),
        pSeed(2, 'Alessandro', 'LD', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(3, 'Chicão', 'ZAG', { avgRating: 8.2 }),
        pSeed(13, 'Paulo André', 'ZAG', { avgRating: 8.3 }),
        pSeed(6, 'Fábio Santos', 'LE', { avgRating: 8.1 }),
        pSeed(5, 'Ralf', 'VOL', { avgRating: 8.4 }),
        pSeed(8, 'Paulinho', 'VOL', { avgRating: 8.5 }),
        pSeed(20, 'Danilo', 'MEI', { avgRating: 8.4 }),
        pSeed(23, 'Jorge Henrique', 'ATA', { avgRating: 8.0 }),
        pSeed(11, 'Emerson Sheik', 'ATA', { avgRating: 8.2 }),
        pSeed(9, 'Paolo Guerrero', 'ATA', { roleTag: 'Herói do Título', goals: 2, avgRating: 9.1 }),
      ],
    },
    {
      id: 'cor-br-2017',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2017',
      year: 2017,
      tier: 'nacional',
      coachName: 'Fábio Carille',
      formation: '4-2-3-1',
      decisiveScore: 'Corinthians 3 x 1 Fluminense (72 Pontos)',
      decisiveVenue: 'Arena Corinthians, São Paulo',
      campaignRecord: '21V · 9E · 8D · 50 GP · 30 GC',
      historicalNote:
        'Heptacampeonato brasileiro com primeiro turno invicto e Jô dividindo a artilharia e o prêmio de Craque do Brasileirão.',
      players: [
        pSeed(12, 'Cássio', 'GOL', { roleTag: 'Capitão', avgRating: 8.3 }),
        pSeed(23, 'Fagner', 'LD', { assists: 6, avgRating: 8.0 }),
        pSeed(4, 'Balbuena', 'ZAG', { goals: 4, avgRating: 8.3 }),
        pSeed(3, 'Pablo', 'ZAG', { avgRating: 8.0 }),
        pSeed(13, 'Guilherme Arana', 'LE', { goals: 2, assists: 5, avgRating: 8.1 }),
        pSeed(5, 'Gabriel', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Maycon', 'VOL', { goals: 1, avgRating: 7.8 }),
        pSeed(26, 'Rodriguinho', 'MEI', { goals: 3, assists: 4, avgRating: 8.1 }),
        pSeed(10, 'Jadson', 'MEI', { goals: 6, assists: 5, avgRating: 8.1 }),
        pSeed(11, 'Ángel Romero', 'ATA', { goals: 3, avgRating: 7.9 }),
        pSeed(7, 'Jô', 'ATA', { roleTag: 'Artilheiro · Craque', goals: 18, avgRating: 8.8 }),
      ],
    },
  ],

  botafogo: [
    {
      id: 'bot-lib-2024',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2024',
      year: 2024,
      tier: 'continental',
      coachName: 'Artur Jorge',
      formation: '4-2-3-1',
      decisiveScore: 'Botafogo 3 x 1 Atlético-MG',
      decisiveVenue: 'Estádio Mâs Monumental, Buenos Aires',
      campaignRecord: '9V · 4E · 4D · 31 GP · 17 GC',
      historicalNote:
        'Conquista épica da primeira Libertadores alvinegra atuando com um jogador a menos desde o primeiro minuto em Buenos Aires.',
      players: [
        pSeed(12, 'John', 'GOL', { avgRating: 8.4 }),
        pSeed(22, 'Vitinho', 'LD', { avgRating: 7.8 }),
        pSeed(20, 'Alexander Barboza', 'ZAG', { avgRating: 8.2 }),
        pSeed(15, 'Bastos', 'ZAG', { avgRating: 8.1 }),
        pSeed(13, 'Alex Telles', 'LE', { goals: 1, assists: 2, avgRating: 8.2 }),
        pSeed(17, 'Marlon Freitas', 'VOL', { roleTag: 'Capitão', assists: 3, avgRating: 8.4 }),
        pSeed(26, 'Gregore', 'VOL', { avgRating: 7.7 }),
        pSeed(7, 'Luiz Henrique', 'ATA', { roleTag: 'Rei da América · Craque', goals: 4, assists: 3, avgRating: 9.0 }),
        pSeed(18, 'Thiago Almada', 'MEI', { goals: 3, assists: 2, avgRating: 8.4 }),
        pSeed(10, 'Jefferson Savarino', 'MEI', { goals: 4, assists: 4, avgRating: 8.5 }),
        pSeed(99, 'Igor Jesus', 'ATA', { goals: 5, assists: 2, avgRating: 8.6 }),
        pSeed(11, 'Júnior Santos', 'ATA', { isStarter: false, roleTag: 'Artilheiro · Gol do Título', goals: 10, avgRating: 8.8 }),
      ],
    },
    {
      id: 'bot-br-2024',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2024',
      year: 2024,
      tier: 'nacional',
      coachName: 'Artur Jorge',
      formation: '4-2-3-1',
      decisiveScore: 'Botafogo 2 x 1 São Paulo (79 Pontos)',
      decisiveVenue: 'Estádio Nilton Santos, Rio de Janeiro',
      campaignRecord: '23V · 10E · 5D · 59 GP · 29 GC',
      historicalNote:
        'Ano dourado completado com o tricampeonato brasileiro oito dias após a glória em Buenos Aires.',
      players: [
        pSeed(12, 'John', 'GOL', { avgRating: 8.2 }),
        pSeed(22, 'Vitinho', 'LD', { avgRating: 7.9 }),
        pSeed(15, 'Bastos', 'ZAG', { goals: 3, avgRating: 8.3 }),
        pSeed(20, 'Alexander Barboza', 'ZAG', { avgRating: 8.1 }),
        pSeed(13, 'Alex Telles', 'LE', { assists: 4, avgRating: 8.0 }),
        pSeed(17, 'Marlon Freitas', 'VOL', { roleTag: 'Capitão', assists: 5, avgRating: 8.3 }),
        pSeed(26, 'Gregore', 'VOL', { goals: 3, avgRating: 8.2 }),
        pSeed(7, 'Luiz Henrique', 'ATA', { goals: 7, assists: 4, avgRating: 8.6 }),
        pSeed(18, 'Thiago Almada', 'MEI', { goals: 3, assists: 3, avgRating: 8.2 }),
        pSeed(10, 'Jefferson Savarino', 'MEI', { roleTag: 'Maestro', goals: 8, assists: 7, avgRating: 8.7 }),
        pSeed(99, 'Igor Jesus', 'ATA', { goals: 5, assists: 4, avgRating: 8.4 }),
      ],
    },
    {
      id: 'bot-br-1995',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 1995',
      year: 1995,
      tier: 'nacional',
      coachName: 'Paulo Autuori',
      formation: '4-4-2',
      decisiveScore: 'Santos 1 x 1 Botafogo (3 x 2 agr.)',
      decisiveVenue: 'Estádio do Pacaembu, São Paulo',
      campaignRecord: '14V · 9E · 4D · 46 GP · 25 GC',
      historicalNote:
        'Bicampeonato brasileiro eternizado pela dupla Túlio Maravilha e Donizete Pantera diante de um Pacaembu lotado.',
      players: [
        pSeed(1, 'Wágner', 'GOL', { avgRating: 8.2 }),
        pSeed(2, 'Wilson Goiano', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Wilson Gottardo', 'ZAG', { roleTag: 'Capitão', avgRating: 8.4 }),
        pSeed(4, 'Gonçalves', 'ZAG', { avgRating: 8.3 }),
        pSeed(6, 'André Silva', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Leandro Ávila', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Jamir', 'VOL', { avgRating: 7.9 }),
        pSeed(10, 'Sérgio Manoel', 'MEI', { goals: 5, assists: 7, avgRating: 8.5 }),
        pSeed(11, 'Beto', 'MEI', { goals: 3, avgRating: 8.0 }),
        pSeed(7, 'Donizete Pantera', 'ATA', { goals: 7, assists: 5, avgRating: 8.7 }),
        pSeed(9, 'Túlio Maravilha', 'ATA', { roleTag: 'Artilheiro · Rei do Rio', goals: 23, avgRating: 9.2 }),
      ],
    },
  ],

  fluminense: [
    {
      id: 'flu-lib-2023',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2023',
      year: 2023,
      tier: 'continental',
      coachName: 'Fernando Diniz',
      formation: '4-2-3-1',
      decisiveScore: 'Fluminense 2 x 1 Boca Juniors (prorr.)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '8V · 3E · 2D · 24 GP · 12 GC',
      historicalNote:
        'Glória eterna no Maracanã com gol de Germán Cano e bomba histórica de John Kennedy na prorrogação.',
      players: [
        pSeed(1, 'Fábio', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Samuel Xavier', 'LD', { goals: 2, avgRating: 8.1 }),
        pSeed(33, 'Nino', 'ZAG', { roleTag: 'Capitão', avgRating: 8.5 }),
        pSeed(30, 'Felipe Melo', 'ZAG', { avgRating: 8.0 }),
        pSeed(12, 'Marcelo', 'LE', { avgRating: 8.3 }),
        pSeed(7, 'André', 'VOL', { avgRating: 8.6 }),
        pSeed(8, 'Matheus Martinelli', 'VOL', { avgRating: 8.0 }),
        pSeed(10, 'Paulo Henrique Ganso', 'MEI', { assists: 4, avgRating: 8.2 }),
        pSeed(21, 'Jhon Arias', 'ATA', { goals: 2, assists: 4, avgRating: 8.7 }),
        pSeed(11, 'Keno', 'ATA', { assists: 5, avgRating: 8.4 }),
        pSeed(14, 'Germán Cano', 'ATA', { roleTag: 'Artilheiro · Rei da América', goals: 13, avgRating: 9.2 }),
        pSeed(9, 'John Kennedy', 'ATA', { isStarter: false, roleTag: 'Gol do Título', goals: 4, avgRating: 8.8 }),
      ],
    },
    {
      id: 'flu-br-2012',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2012',
      year: 2012,
      tier: 'nacional',
      coachName: 'Abel Braga',
      formation: '4-2-3-1',
      decisiveScore: 'Palmeiras 2 x 3 Fluminense (77 Pontos)',
      decisiveVenue: 'Prudentão, Presidente Prudente',
      campaignRecord: '22V · 11E · 5D · 61 GP · 33 GC',
      historicalNote:
        'Tetracampeonato brasileiro antecipado com Fred artilheiro do campeonato e Diego Cavalieri fechando o gol.',
      players: [
        pSeed(12, 'Diego Cavalieri', 'GOL', { avgRating: 8.5 }),
        pSeed(2, 'Bruno', 'LD', { assists: 5, avgRating: 7.9 }),
        pSeed(4, 'Gum', 'ZAG', { avgRating: 8.0 }),
        pSeed(3, 'Leandro Euzébio', 'ZAG', { avgRating: 7.9 }),
        pSeed(6, 'Carlinhos', 'LE', { assists: 5, avgRating: 8.0 }),
        pSeed(5, 'Edinho', 'VOL', { avgRating: 7.8 }),
        pSeed(8, 'Jean', 'VOL', { goals: 2, avgRating: 8.2 }),
        pSeed(20, 'Deco', 'MEI', { goals: 1, assists: 7, avgRating: 8.5 }),
        pSeed(7, 'Thiago Neves', 'MEI', { goals: 5, assists: 6, avgRating: 8.2 }),
        pSeed(11, 'Wellington Nem', 'ATA', { goals: 6, assists: 7, avgRating: 8.4 }),
        pSeed(9, 'Fred', 'ATA', { roleTag: 'Capitão · Artilheiro', goals: 20, avgRating: 9.0 }),
      ],
    },
  ],

  vasco: [
    {
      id: 'vas-lib-1998',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 1998',
      year: 1998,
      tier: 'continental',
      coachName: 'Antônio Lopes',
      formation: '4-4-2',
      decisiveScore: 'Barcelona-EQU 1 x 2 Vasco (4 x 1 agr.)',
      decisiveVenue: 'Estádio Monumental de Guayaquil, Equador',
      campaignRecord: '7V · 4E · 3D · 17 GP · 12 GC',
      historicalNote:
        'Centenário consagrado com o título continental após eliminar Cruzeiro, Grêmio e River Plate com falta histórica de Juninho Pernambucano.',
      players: [
        pSeed(1, 'Carlos Germano', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Vágner', 'LD', { avgRating: 7.8 }),
        pSeed(3, 'Odvan', 'ZAG', { avgRating: 8.1 }),
        pSeed(4, 'Mauro Galvão', 'ZAG', { roleTag: 'Capitão', avgRating: 8.6 }),
        pSeed(6, 'Felipe', 'LE', { goals: 2, assists: 5, avgRating: 8.5 }),
        pSeed(5, 'Nasa', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Luisinho', 'VOL', { avgRating: 8.0 }),
        pSeed(11, 'Juninho Pernambucano', 'MEI', { roleTag: 'Gol Monumental', goals: 3, assists: 4, avgRating: 8.8 }),
        pSeed(10, 'Pedrinho', 'MEI', { goals: 4, assists: 3, avgRating: 8.4 }),
        pSeed(7, 'Donizete', 'ATA', { goals: 5, avgRating: 8.5 }),
        pSeed(9, 'Luizão', 'ATA', { roleTag: 'Artilheiro', goals: 7, avgRating: 8.7 }),
      ],
    },
    {
      id: 'vas-br-1997',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 1997',
      year: 1997,
      tier: 'nacional',
      coachName: 'Antônio Lopes',
      formation: '4-4-2',
      decisiveScore: 'Vasco 0 x 0 Palmeiras (Campeão pela campanha)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '19V · 6E · 8D · 69 GP · 45 GC',
      historicalNote:
        'Campanha histórica de Edmundo, que quebrou o recorde de gols em uma edição do Brasileirão com 29 gols.',
      players: [
        pSeed(1, 'Carlos Germano', 'GOL', { avgRating: 8.3 }),
        pSeed(2, 'Maricá', 'LD', { avgRating: 7.8 }),
        pSeed(3, 'Odvan', 'ZAG', { avgRating: 8.1 }),
        pSeed(4, 'Mauro Galvão', 'ZAG', { roleTag: 'Capitão', avgRating: 8.5 }),
        pSeed(6, 'Felipe', 'LE', { assists: 6, avgRating: 8.3 }),
        pSeed(5, 'Luisinho', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Juninho Pernambucano', 'MEI', { goals: 4, assists: 6, avgRating: 8.4 }),
        pSeed(11, 'Ramon Menezes', 'MEI', { goals: 7, assists: 5, avgRating: 8.3 }),
        pSeed(7, 'Evair', 'ATA', { goals: 8, avgRating: 8.2 }),
        pSeed(10, 'Edmundo', 'ATA', { roleTag: 'Animal · Recordista (29 gols)', goals: 29, assists: 8, avgRating: 9.5 }),
        pSeed(9, 'Pedrinho', 'MEI', { goals: 3, avgRating: 8.0 }),
      ],
    },
  ],

  atleticomg: [
    {
      id: 'cam-lib-2013',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2013',
      year: 2013,
      tier: 'continental',
      coachName: 'Cuca',
      formation: '4-2-3-1',
      decisiveScore: 'Atlético-MG 2 x 0 Olimpia (4-3 pên.)',
      decisiveVenue: 'Estádio Mineirão, Belo Horizonte',
      campaignRecord: '8V · 2E · 4D · 29 GP · 18 GC',
      historicalNote:
        'Campanha milagrosa do "Eu Acredito", com pênalti defendido por Victor contra o Tijuana e brilho de Ronaldinho Gaúcho, Jô e Tardelli.',
      players: [
        pSeed(1, 'Victor', 'GOL', { roleTag: 'São Victor do Horto', avgRating: 9.0 }),
        pSeed(2, 'Marcos Rocha', 'LD', { assists: 4, avgRating: 8.1 }),
        pSeed(3, 'Leonardo Silva', 'ZAG', { roleTag: 'Gol na Final', goals: 2, avgRating: 8.4 }),
        pSeed(4, 'Réver', 'ZAG', { roleTag: 'Capitão', goals: 2, avgRating: 8.4 }),
        pSeed(6, 'Júnior César', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Pierre', 'VOL', { avgRating: 8.1 }),
        pSeed(8, 'Josué', 'VOL', { avgRating: 8.0 }),
        pSeed(10, 'Ronaldinho Gaúcho', 'MEI', { roleTag: 'Rei da América', goals: 4, assists: 7, avgRating: 9.1 }),
        pSeed(11, 'Bernard', 'ATA', { goals: 4, assists: 3, avgRating: 8.4 }),
        pSeed(9, 'Diego Tardelli', 'ATA', { goals: 6, assists: 4, avgRating: 8.6 }),
        pSeed(7, 'Jô', 'ATA', { roleTag: 'Artilheiro', goals: 7, avgRating: 8.7 }),
      ],
    },
    {
      id: 'cam-br-2021',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2021',
      year: 2021,
      tier: 'nacional',
      coachName: 'Cuca',
      formation: '4-2-3-1',
      decisiveScore: 'Bahia 2 x 3 Atlético-MG (84 Pontos)',
      decisiveVenue: 'Fonte Nova / Mineirão',
      campaignRecord: '26V · 6E · 6D · 67 GP · 34 GC',
      historicalNote:
        'Fim do jejum de 50 anos com campanha avassaladora liderada por Hulk, artilheiro e melhor jogador do campeonato.',
      players: [
        pSeed(22, 'Everson', 'GOL', { avgRating: 8.2 }),
        pSeed(25, 'Mariano', 'LD', { assists: 4, avgRating: 8.0 }),
        pSeed(4, 'Réver', 'ZAG', { roleTag: 'Capitão', avgRating: 8.0 }),
        pSeed(3, 'Junior Alonso', 'ZAG', { avgRating: 8.4 }),
        pSeed(13, 'Guilherme Arana', 'LE', { goals: 1, assists: 6, avgRating: 8.5 }),
        pSeed(29, 'Allan', 'VOL', { avgRating: 8.2 }),
        pSeed(8, 'Jair', 'VOL', { goals: 3, avgRating: 8.1 }),
        pSeed(15, 'Matías Zaracho', 'MEI', { goals: 7, avgRating: 8.4 }),
        pSeed(26, 'Nacho Fernández', 'MEI', { goals: 5, assists: 6, avgRating: 8.3 }),
        pSeed(11, 'Keno', 'ATA', { goals: 5, assists: 4, avgRating: 8.1 }),
        pSeed(7, 'Hulk', 'ATA', { roleTag: 'Artilheiro · Craque', goals: 19, assists: 7, avgRating: 9.2 }),
      ],
    },
  ],

  cruzeiro: [
    {
      id: 'cru-lib-1997',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 1997',
      year: 1997,
      tier: 'continental',
      coachName: 'Paulo Autuori',
      formation: '4-4-2',
      decisiveScore: 'Cruzeiro 1 x 0 Sporting Cristal',
      decisiveVenue: 'Estádio Mineirão, Belo Horizonte',
      campaignRecord: '8V · 1E · 5D · 22 GP · 14 GC',
      historicalNote:
        'Bicampeonato continental no Mineirão diante de mais de 100 mil torcedores, com gol decisivo de Elivélton e defesas de Dida.',
      players: [
        pSeed(1, 'Dida', 'GOL', { roleTag: 'Muralha', avgRating: 8.6 }),
        pSeed(2, 'Vítor', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Gélson Baresi', 'ZAG', { avgRating: 8.0 }),
        pSeed(4, 'Gottardo', 'ZAG', { roleTag: 'Capitão', avgRating: 8.3 }),
        pSeed(6, 'Nonato', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Fabinho', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Ricardinho', 'VOL', { avgRating: 8.2 }),
        pSeed(10, 'Palhinha', 'MEI', { goals: 5, assists: 4, avgRating: 8.5 }),
        pSeed(11, 'Elivélton', 'MEI', { roleTag: 'Gol do Título', goals: 3, avgRating: 8.4 }),
        pSeed(7, 'Cleisson', 'MEI', { avgRating: 7.9 }),
        pSeed(9, 'Marcelo Ramos', 'ATA', { goals: 4, avgRating: 8.2 }),
      ],
    },
    {
      id: 'cru-br-2003',
      competitionName: 'Campeonato Brasileiro (Tríplice Coroa)',
      shortCompetition: 'Brasileirão 2003',
      year: 2003,
      tier: 'nacional',
      coachName: 'Vanderlei Luxemburgo',
      formation: '4-4-2',
      decisiveScore: 'Cruzeiro 2 x 1 Paysandu (100 Pontos)',
      decisiveVenue: 'Estádio Mineirão, Belo Horizonte',
      campaignRecord: '31V · 7E · 8D · 102 GP · 47 GC',
      historicalNote:
        'Tríplice Coroa inesquecível com 100 pontos e 102 gols marcados no primeiro Brasileirão de pontos corridos, comandado por Alex.',
      players: [
        pSeed(1, 'Gomes', 'GOL', { avgRating: 8.2 }),
        pSeed(2, 'Maurinho', 'LD', { assists: 6, avgRating: 8.1 }),
        pSeed(3, 'Cris', 'ZAG', { goals: 3, avgRating: 8.3 }),
        pSeed(4, 'Edu Dracena', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Leandro', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Augusto Recife', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Maldonado', 'VOL', { avgRating: 8.2 }),
        pSeed(14, 'Wendell', 'MEI', { avgRating: 7.9 }),
        pSeed(10, 'Alex', 'MEI', { roleTag: 'Capitão · 23G / 15A', goals: 23, assists: 15, avgRating: 9.4 }),
        pSeed(7, 'Mota', 'ATA', { goals: 13, avgRating: 8.2 }),
        pSeed(9, 'Aristizábal', 'ATA', { goals: 21, avgRating: 8.7 }),
        pSeed(11, 'Deivid', 'ATA', { isStarter: false, goals: 15, avgRating: 8.5 }),
      ],
    },
    {
      id: 'cru-cdb-2018',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 2018',
      year: 2018,
      tier: 'nacional',
      coachName: 'Mano Menezes',
      formation: '4-2-3-1',
      decisiveScore: 'Corinthians 1 x 2 Cruzeiro (3 x 1 agr.)',
      decisiveVenue: 'Arena Corinthians, São Paulo',
      campaignRecord: '5V · 2E · 1D · 10 GP · 5 GC',
      historicalNote:
        'Hexacampeonato da Copa do Brasil com gol decisivo de Arrascaeta em Itaquera e campanha defensiva sólida.',
      players: [
        pSeed(1, 'Fábio', 'GOL', { roleTag: 'Lenda Celeste', avgRating: 8.4 }),
        pSeed(2, 'Edílson', 'LD', { avgRating: 7.8 }),
        pSeed(26, 'Dedé', 'ZAG', { avgRating: 8.5 }),
        pSeed(4, 'Léo', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Egídio', 'LE', { assists: 2, avgRating: 7.8 }),
        pSeed(8, 'Henrique', 'VOL', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(29, 'Lucas Romero', 'VOL', { avgRating: 7.9 }),
        pSeed(18, 'Robinho', 'MEI', { goals: 2, assists: 3, avgRating: 8.1 }),
        pSeed(30, 'Thiago Neves', 'MEI', { goals: 3, avgRating: 8.2 }),
        pSeed(10, 'Giorgian De Arrascaeta', 'MEI', { roleTag: 'Gol do Título', goals: 2, assists: 2, avgRating: 8.7 }),
        pSeed(17, 'Barcos', 'ATA', { goals: 2, avgRating: 7.9 }),
      ],
    },
  ],

  internacional: [
    {
      id: 'int-mundial-2006',
      competitionName: 'Copa do Mundo de Clubes FIFA',
      shortCompetition: 'Mundial 2006',
      year: 2006,
      tier: 'mundial',
      coachName: 'Abel Braga',
      formation: '4-4-2',
      decisiveScore: 'Internacional 1 x 0 Barcelona',
      decisiveVenue: 'Estádio Internacional de Yokohama, Japão',
      campaignRecord: '2V · 0E · 0D · 3 GP · 1 GC',
      historicalNote:
        'Vitória memorável sobre o Barcelona de Ronaldinho Gaúcho com assistência de Iarley e toque histórico de Adriano Gabiru.',
      players: [
        pSeed(1, 'Clemer', 'GOL', { avgRating: 8.5 }),
        pSeed(2, 'Ceará', 'LD', { avgRating: 8.3 }),
        pSeed(3, 'Índio', 'ZAG', { avgRating: 8.4 }),
        pSeed(4, 'Fabiano Eller', 'ZAG', { avgRating: 8.3 }),
        pSeed(15, 'Rubens Cardoso', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Wellington Monteiro', 'VOL', { avgRating: 8.1 }),
        pSeed(8, 'Edinho', 'VOL', { avgRating: 8.2 }),
        pSeed(7, 'Alex', 'MEI', { avgRating: 8.0 }),
        pSeed(10, 'Iarley', 'ATA', { roleTag: 'Bola de Prata · Assistência', assists: 2, avgRating: 8.9 }),
        pSeed(11, 'Alexandre Pato', 'ATA', { goals: 1, avgRating: 8.3 }),
        pSeed(9, 'Fernandão', 'ATA', { roleTag: 'Capitão Eterno', avgRating: 8.7 }),
        pSeed(16, 'Adriano Gabiru', 'MEI', { isStarter: false, roleTag: 'Gol do Título', goals: 1, avgRating: 9.0 }),
      ],
    },
    {
      id: 'int-lib-2010',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2010',
      year: 2010,
      tier: 'continental',
      coachName: 'Celso Roth',
      formation: '4-2-3-1',
      decisiveScore: 'Internacional 3 x 2 Chivas (5 x 3 agr.)',
      decisiveVenue: 'Estádio Beira-Rio, Porto Alegre',
      campaignRecord: '8V · 3E · 3D · 20 GP · 12 GC',
      historicalNote:
        'Bicampeonato da América dentro do Beira-Rio com show de D’Alessandro, Giuliano e gols de Rafael Sóbis, Leandro Damião e Bolívar.',
      players: [
        pSeed(28, 'Renan', 'GOL', { avgRating: 7.9 }),
        pSeed(4, 'Nei', 'LD', { avgRating: 7.8 }),
        pSeed(2, 'Bolívar', 'ZAG', { roleTag: 'Capitão', goals: 1, avgRating: 8.3 }),
        pSeed(3, 'Índio', 'ZAG', { goals: 1, avgRating: 8.2 }),
        pSeed(6, 'Kléber', 'LE', { assists: 4, avgRating: 8.1 }),
        pSeed(5, 'Pablo Guiñazú', 'VOL', { avgRating: 8.4 }),
        pSeed(8, 'Sandro', 'VOL', { avgRating: 8.2 }),
        pSeed(10, 'Andrés D’Alessandro', 'MEI', { roleTag: 'Maestro', goals: 1, assists: 6, avgRating: 8.7 }),
        pSeed(11, 'Giuliano', 'MEI', { roleTag: 'Craque do Torneio', goals: 6, assists: 2, avgRating: 8.9 }),
        pSeed(7, 'Taison', 'ATA', { goals: 2, assists: 3, avgRating: 8.2 }),
        pSeed(9, 'Alecsandro', 'ATA', { goals: 6, avgRating: 8.3 }),
        pSeed(11 + 16, 'Rafael Sóbis', 'ATA', { isStarter: false, roleTag: 'Gol da Final', goals: 2, avgRating: 8.4 }),
      ],
    },
  ],

  gremio: [
    {
      id: 'gre-mundial-1983',
      competitionName: 'Copa Intercontinental (Mundial)',
      shortCompetition: 'Mundial 1983',
      year: 1983,
      tier: 'mundial',
      coachName: 'Valdir Espinosa',
      formation: '4-3-3',
      decisiveScore: 'Grêmio 2 x 1 Hamburgo (prorr.)',
      decisiveVenue: 'Estádio Nacional de Tóquio, Japão',
      campaignRecord: 'Final Única · 2 GP · 1 GC',
      historicalNote:
        'Atuação lendária de Renato Portaluppi marcando os dois gols em Tóquio na prorrogação para conquistar o mundo.',
      players: [
        pSeed(1, 'Mazarópi', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Paulo Roberto', 'LD', { avgRating: 8.1 }),
        pSeed(3, 'Baidek', 'ZAG', { avgRating: 8.2 }),
        pSeed(4, 'Hugo De León', 'ZAG', { roleTag: 'Capitão', avgRating: 8.8 }),
        pSeed(6, 'Paulo César Magalhães', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'China', 'VOL', { avgRating: 8.2 }),
        pSeed(8, 'Osvaldo', 'MEI', { avgRating: 8.3 }),
        pSeed(10, 'Mário Sérgio', 'MEI', { assists: 1, avgRating: 8.6 }),
        pSeed(7, 'Renato Portaluppi', 'ATA', { roleTag: 'Craque · 2 Gols na Final', goals: 2, avgRating: 9.7 }),
        pSeed(11, 'Caju', 'ATA', { avgRating: 8.1 }),
        pSeed(9, 'Tarciso', 'ATA', { assists: 1, avgRating: 8.4 }),
      ],
    },
    {
      id: 'gre-lib-2017',
      competitionName: 'Copa Libertadores da América',
      shortCompetition: 'Libertadores 2017',
      year: 2017,
      tier: 'continental',
      coachName: 'Renato Portaluppi',
      formation: '4-2-3-1',
      decisiveScore: 'Lanús 1 x 2 Grêmio (3 x 1 agr.)',
      decisiveVenue: 'Estádio La Fortaleza, Lanús, Argentina',
      campaignRecord: '10V · 2E · 2D · 25 GP · 9 GC',
      historicalNote:
        'Tricampeonato continental fora de casa com futebol envolvente de Arthur, Geromel, Kannemann e o Rei da América Luan.',
      players: [
        pSeed(1, 'Marcelo Grohe', 'GOL', { roleTag: 'Defesa do Século', avgRating: 8.8 }),
        pSeed(2, 'Edílson', 'LD', { goals: 1, avgRating: 8.0 }),
        pSeed(3, 'Pedro Geromel', 'ZAG', { roleTag: 'Capitão', avgRating: 8.7 }),
        pSeed(4, 'Walter Kannemann', 'ZAG', { avgRating: 8.5 }),
        pSeed(12, 'Bruno Cortez', 'LE', { avgRating: 7.9 }),
        pSeed(29, 'Arthur', 'VOL', { roleTag: 'Craque da Final', avgRating: 8.8 }),
        pSeed(25, 'Jaílson', 'VOL', { avgRating: 8.0 }),
        pSeed(17, 'Ramiro', 'MEI', { goals: 2, avgRating: 8.1 }),
        pSeed(7, 'Luan', 'MEI', { roleTag: 'Rei da América', goals: 8, assists: 3, avgRating: 9.1 }),
        pSeed(21, 'Fernandinho', 'ATA', { roleTag: 'Gol na Final', goals: 3, avgRating: 8.2 }),
        pSeed(18, 'Lucas Barrios', 'ATA', { goals: 6, avgRating: 8.3 }),
      ],
    },
  ],

  bahia: [
    {
      id: 'bah-br-1988',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 1988',
      year: 1988,
      tier: 'nacional',
      coachName: 'Evaristo de Macedo',
      formation: '4-4-2',
      decisiveScore: 'Internacional 0 x 0 Bahia (2 x 1 agr.)',
      decisiveVenue: 'Estádio Beira-Rio, Porto Alegre',
      campaignRecord: '13V · 11E · 5D · 33 GP · 23 GC',
      historicalNote:
        'Bicampeonato nacional inesquecível com Bobô regendo o meio-campo tricolor e Charles iluminado no ataque.',
      players: [
        pSeed(1, 'Ronaldo', 'GOL', { avgRating: 8.4 }),
        pSeed(2, 'Tarantini', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'João Marcelo', 'ZAG', { avgRating: 8.2 }),
        pSeed(4, 'Claudir', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Paulo Rodrigues', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Paulo Martins', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Gil Sergipano', 'VOL', { avgRating: 8.0 }),
        pSeed(10, 'Bobô', 'MEI', { roleTag: 'Maestro · 2 Gols na Final', goals: 8, assists: 7, avgRating: 9.2 }),
        pSeed(11, 'Zé Carlos', 'MEI', { goals: 5, avgRating: 8.3 }),
        pSeed(7, 'Osmar', 'ATA', { goals: 4, avgRating: 8.0 }),
        pSeed(9, 'Charles', 'ATA', { roleTag: 'Artilheiro', goals: 9, avgRating: 8.5 }),
      ],
    },
  ],

  athleticopr: [
    {
      id: 'cap-br-2001',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 2001',
      year: 2001,
      tier: 'nacional',
      coachName: 'Geninho',
      formation: '4-4-2',
      decisiveScore: 'São Caetano 0 x 1 Athletico-PR (5 x 2 agr.)',
      decisiveVenue: 'Anacleto Campanella, São Caetano do Sul',
      campaignRecord: '19V · 6E · 8D · 68 GP · 45 GC',
      historicalNote:
        'Título nacional histórico do Furacão com ataque letal formado por Alex Mineiro e Kléber Pereira.',
      players: [
        pSeed(1, 'Flávio', 'GOL', { avgRating: 8.1 }),
        pSeed(2, 'Alessandro', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Nem', 'ZAG', { roleTag: 'Capitão', avgRating: 8.2 }),
        pSeed(4, 'Gustavo', 'ZAG', { avgRating: 8.1 }),
        pSeed(6, 'Fabiano', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Cocito', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Kleberson', 'VOL', { goals: 3, assists: 6, avgRating: 8.6 }),
        pSeed(10, 'Adriano Gabiru', 'MEI', { goals: 5, assists: 5, avgRating: 8.3 }),
        pSeed(11, 'Souza', 'MEI', { goals: 4, avgRating: 8.0 }),
        pSeed(7, 'Kléber Pereira', 'ATA', { goals: 17, avgRating: 8.6 }),
        pSeed(9, 'Alex Mineiro', 'ATA', { roleTag: 'Craque da Final · 8G no Mata-Mata', goals: 17, avgRating: 9.1 }),
      ],
    },
    {
      id: 'cap-cdb-2019',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 2019',
      year: 2019,
      tier: 'nacional',
      coachName: 'Tiago Nunes',
      formation: '4-2-3-1',
      decisiveScore: 'Internacional 1 x 2 Athletico-PR (3 x 1 agr.)',
      decisiveVenue: 'Estádio Beira-Rio, Porto Alegre',
      campaignRecord: '5V · 2E · 1D · 12 GP · 6 GC',
      historicalNote:
        'Campeão inédito vencendo as duas partidas da final com passe de calcanhar memorável de Marcelo Cirino e gol de Rony.',
      players: [
        pSeed(1, 'Santos', 'GOL', { avgRating: 8.4 }),
        pSeed(23, 'Khellven', 'LD', { avgRating: 7.8 }),
        pSeed(14, 'Robson Bambu', 'ZAG', { avgRating: 8.0 }),
        pSeed(4, 'Léo Pereira', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Márcio Azevedo', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Wellington', 'VOL', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(39, 'Bruno Guimarães', 'VOL', { roleTag: 'Maestro', goals: 2, assists: 3, avgRating: 8.8 }),
        pSeed(18, 'Léo Cittadini', 'MEI', { roleTag: 'Gol na Final', goals: 2, avgRating: 8.2 }),
        pSeed(11, 'Nikão', 'ATA', { assists: 3, avgRating: 8.2 }),
        pSeed(7, 'Rony', 'ATA', { roleTag: 'Gol do Título', goals: 2, assists: 2, avgRating: 8.5 }),
        pSeed(9, 'Marco Ruben', 'ATA', { goals: 2, avgRating: 8.1 }),
      ],
    },
  ],

  coritiba: [
    {
      id: 'cfc-br-1985',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 1985',
      year: 1985,
      tier: 'nacional',
      coachName: 'Ênio Andrade',
      formation: '4-3-3',
      decisiveScore: 'Bangu 1 x 1 Coritiba (6-5 pên.)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '12V · 7E · 10D · 25 GP · 27 GC',
      historicalNote:
        'Primeira estrela nacional do futebol paranaense em final épica nos pênaltis no Maracanã com gol de falta de Índio.',
      players: [
        pSeed(1, 'Rafael Cammarota', 'GOL', { roleTag: 'Herói dos Pênaltis', avgRating: 8.6 }),
        pSeed(2, 'André', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Gomes', 'ZAG', { roleTag: 'Capitão', avgRating: 8.2 }),
        pSeed(4, 'Heraldo', 'ZAG', { avgRating: 8.1 }),
        pSeed(6, 'Dida', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Almir', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Marildo', 'MEI', { avgRating: 8.1 }),
        pSeed(10, 'Toby', 'MEI', { goals: 3, avgRating: 8.3 }),
        pSeed(7, 'Lela', 'ATA', { goals: 5, avgRating: 8.4 }),
        pSeed(11, 'Édson', 'ATA', { goals: 4, avgRating: 8.2 }),
        pSeed(9, 'Índio', 'ATA', { roleTag: 'Gol no Maracanã', goals: 6, avgRating: 8.6 }),
      ],
    },
  ],

  sport: [
    {
      id: 'spo-cdb-2008',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 2008',
      year: 2008,
      tier: 'nacional',
      coachName: 'Nelsinho Baptista',
      formation: '4-4-2',
      decisiveScore: 'Sport 2 x 0 Corinthians (4 x 4 agr., gols fora)',
      decisiveVenue: 'Ilha do Retiro, Recife',
      campaignRecord: '7V · 2E · 3D · 22 GP · 11 GC',
      historicalNote:
        'Ilha do Retiro em êxtase com gols de Carlinhos Bala e Luciano Henrique para dar ao Nordeste sua segunda Copa do Brasil.',
      players: [
        pSeed(1, 'Magrão', 'GOL', { roleTag: 'Paredão da Ilha', avgRating: 8.7 }),
        pSeed(2, 'Diogo', 'LD', { avgRating: 7.8 }),
        pSeed(3, 'Igor', 'ZAG', { avgRating: 8.0 }),
        pSeed(4, 'Durval', 'ZAG', { roleTag: 'Capitão · Xerife', avgRating: 8.5 }),
        pSeed(6, 'Dutra', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Daniel Paulista', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Sandro Goiano', 'VOL', { avgRating: 7.9 }),
        pSeed(10, 'Romerito', 'MEI', { goals: 6, assists: 3, avgRating: 8.6 }),
        pSeed(7, 'Luciano Henrique', 'MEI', { roleTag: 'Gol da Final', goals: 4, avgRating: 8.3 }),
        pSeed(11, 'Carlinhos Bala', 'ATA', { roleTag: 'Herói do Título', goals: 3, avgRating: 8.6 }),
        pSeed(9, 'Leandro Machado', 'ATA', { goals: 3, avgRating: 8.1 }),
      ],
    },
  ],

  fortaleza: [
    {
      id: 'for-cne-2024',
      competitionName: 'Copa do Nordeste',
      shortCompetition: 'Copa do Nordeste 2024',
      year: 2024,
      tier: 'regional',
      coachName: 'Juan Pablo Vojvoda',
      formation: '4-2-3-1',
      decisiveScore: 'CRB 2 x 0 Fortaleza (2 x 2 agr., 5-4 pên.)',
      decisiveVenue: 'Estádio Rei Pelé, Maceió',
      campaignRecord: '5V · 2E · 4D · 18 GP · 11 GC',
      historicalNote:
        'Tricampeonato regional sob comando de Vojvoda consolidando a era mais vitoriosa da história do Leão do Pici.',
      players: [
        pSeed(1, 'João Ricardo', 'GOL', { roleTag: 'Herói dos Pênaltis', avgRating: 8.4 }),
        pSeed(2, 'Tinga', 'LD', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(4, 'Titi', 'ZAG', { avgRating: 7.9 }),
        pSeed(19, 'Emanuel Brítez', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Bruno Pacheco', 'LE', { avgRating: 7.9 }),
        pSeed(88, 'Zé Welison', 'VOL', { avgRating: 7.9 }),
        pSeed(7, 'Tomás Pochettino', 'MEI', { goals: 2, assists: 4, avgRating: 8.2 }),
        pSeed(22, 'Yago Pikachu', 'MEI', { goals: 4, assists: 3, avgRating: 8.4 }),
        pSeed(21, 'Moisés', 'ATA', { roleTag: 'Artilheiro da Campanha', goals: 5, avgRating: 8.5 }),
        pSeed(11, 'Marinho', 'ATA', { goals: 2, avgRating: 7.9 }),
        pSeed(9, 'Juan Martín Lucero', 'ATA', { goals: 4, avgRating: 8.4 }),
      ],
    },
  ],

  guarani: [
    {
      id: 'gua-br-1978',
      competitionName: 'Campeonato Brasileiro Série A',
      shortCompetition: 'Brasileirão 1978',
      year: 1978,
      tier: 'nacional',
      coachName: 'Carlos Alberto Silva',
      formation: '4-3-3',
      decisiveScore: 'Guarani 1 x 0 Palmeiras (2 x 0 agr.)',
      decisiveVenue: 'Brinco de Ouro da Princesa, Campinas',
      campaignRecord: '20V · 8E · 4D · 57 GP · 22 GC',
      historicalNote:
        'Único clube do interior brasileiro campeão da Série A, revelando Careca e Zenon em campanha memorável.',
      players: [
        pSeed(1, 'Neneca', 'GOL', { avgRating: 8.3 }),
        pSeed(2, 'Mauro', 'LD', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(3, 'Gomes', 'ZAG', { avgRating: 8.0 }),
        pSeed(4, 'Édson', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Miranda', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Zé Carlos', 'VOL', { avgRating: 8.1 }),
        pSeed(8, 'Renato', 'MEI', { goals: 7, assists: 6, avgRating: 8.5 }),
        pSeed(10, 'Zenon', 'MEI', { roleTag: 'Maestro', goals: 10, assists: 9, avgRating: 9.0 }),
        pSeed(7, 'Capitão', 'ATA', { goals: 6, avgRating: 8.2 }),
        pSeed(11, 'Bozó', 'ATA', { goals: 8, avgRating: 8.3 }),
        pSeed(9, 'Careca', 'ATA', { roleTag: 'Gol do Título · Craque', goals: 13, avgRating: 9.1 }),
      ],
    },
  ],

  criciuma: [
    {
      id: 'cri-cdb-1991',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 1991',
      year: 1991,
      tier: 'nacional',
      coachName: 'Luiz Felipe Scolari',
      formation: '4-4-2',
      decisiveScore: 'Criciúma 0 x 0 Grêmio (1 x 1 agr., gol fora)',
      decisiveVenue: 'Estádio Heriberto Hülse, Criciúma',
      campaignRecord: '6V · 4E · 0D · 17 GP · 5 GC (Invicto)',
      historicalNote:
        'Conquista nacional invicta comandada por Felipão que projetou o Tigre carvoeiro para a Libertadores.',
      players: [
        pSeed(1, 'Alexandre', 'GOL', { avgRating: 8.3 }),
        pSeed(2, 'Sarandi', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Vilmar', 'ZAG', { roleTag: 'Capitão', avgRating: 8.2 }),
        pSeed(4, 'Altair', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Itá', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Roberto Cavalo', 'VOL', { goals: 2, avgRating: 8.2 }),
        pSeed(8, 'Gelson', 'VOL', { avgRating: 7.9 }),
        pSeed(10, 'Grizzo', 'MEI', { roleTag: 'Artilheiro', goals: 6, avgRating: 8.7 }),
        pSeed(11, 'Jairo Lenzi', 'MEI', { goals: 3, avgRating: 8.3 }),
        pSeed(7, 'Vanderlei', 'ATA', { goals: 2, avgRating: 8.0 }),
        pSeed(9, 'Soares', 'ATA', { goals: 3, avgRating: 8.1 }),
      ],
    },
  ],

  juventude: [
    {
      id: 'juv-cdb-1999',
      competitionName: 'Copa do Brasil',
      shortCompetition: 'Copa do Brasil 1999',
      year: 1999,
      tier: 'nacional',
      coachName: 'Valmir Louruz',
      formation: '4-4-2',
      decisiveScore: 'Botafogo 0 x 0 Juventude (2 x 1 agr.)',
      decisiveVenue: 'Maracanã, Rio de Janeiro',
      campaignRecord: '7V · 3E · 2D · 23 GP · 10 GC',
      historicalNote:
        'Façanha histórica da Serra Gaúcha calando mais de 100 mil pessoas no Maracanã após vencer por 2 a 1 no Alfredo Jaconi.',
      players: [
        pSeed(1, 'Émerson', 'GOL', { roleTag: 'Paredão no Maracanã', avgRating: 8.6 }),
        pSeed(2, 'Marcos Teixeira', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Piccoli', 'ZAG', { roleTag: 'Capitão', avgRating: 8.3 }),
        pSeed(4, 'Capone', 'ZAG', { avgRating: 8.2 }),
        pSeed(6, 'Dênis', 'LE', { avgRating: 7.9 }),
        pSeed(5, 'Roberto', 'VOL', { avgRating: 8.0 }),
        pSeed(8, 'Flávio', 'VOL', { goals: 2, avgRating: 8.1 }),
        pSeed(10, 'Mabília', 'MEI', { goals: 4, assists: 5, avgRating: 8.5 }),
        pSeed(11, 'Lau', 'MEI', { avgRating: 8.0 }),
        pSeed(7, 'Fernando', 'ATA', { goals: 4, avgRating: 8.2 }),
        pSeed(9, 'Márcio Mixirica', 'ATA', { roleTag: 'Artilheiro da Final', goals: 6, avgRating: 8.7 }),
      ],
    },
  ],

  paysandu: [
    {
      id: 'pay-cc-2002',
      competitionName: 'Copa dos Campeões',
      shortCompetition: 'Copa dos Campeões 2002',
      year: 2002,
      tier: 'nacional',
      coachName: 'Givanildo Oliveira',
      formation: '4-4-2',
      decisiveScore: 'Cruzeiro 3 x 4 Paysandu (5 x 5 agr., 3-0 pên.)',
      decisiveVenue: 'Estádio Castelão, Fortaleza',
      campaignRecord: '4V · 1E · 1D · 14 GP · 11 GC',
      historicalNote:
        'Título nacional histórico que classificou o Papão da Curuzu pela primeira vez para a Copa Libertadores da América.',
      players: [
        pSeed(1, 'Marcão', 'GOL', { roleTag: 'Herói dos Pênaltis', avgRating: 8.5 }),
        pSeed(2, 'Marcos', 'LD', { avgRating: 7.9 }),
        pSeed(3, 'Gino', 'ZAG', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(4, 'Sandro', 'ZAG', { avgRating: 8.0 }),
        pSeed(6, 'Luís Fernando', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Sandro Goiano', 'VOL', { avgRating: 8.2 }),
        pSeed(8, 'Rogerinho', 'VOL', { avgRating: 7.9 }),
        pSeed(10, 'Vélber', 'MEI', { goals: 3, assists: 4, avgRating: 8.5 }),
        pSeed(11, 'Jóbson', 'MEI', { goals: 2, avgRating: 8.2 }),
        pSeed(7, 'Vandick', 'ATA', { roleTag: 'Artilheiro · 3 Gols na Final', goals: 5, avgRating: 9.0 }),
        pSeed(9, 'Albertinho', 'ATA', { goals: 3, avgRating: 8.2 }),
      ],
    },
  ],

  chapecoense: [
    {
      id: 'cha-sula-2016',
      competitionName: 'Copa Sul-Americana',
      shortCompetition: 'Sul-Americana 2016',
      year: 2016,
      tier: 'continental',
      coachName: 'Caio Júnior',
      formation: '4-2-3-1',
      decisiveScore: 'Campeã Eterna da Sul-Americana 2016',
      decisiveVenue: 'Arena Condá, Chapecó',
      campaignRecord: '3V · 4E · 1D · 7 GP · 4 GC',
      historicalNote:
        'Homenagem eterna à campanha heroica que uniu o continente sul-americano e colocou Chapecó no topo da América.',
      players: [
        pSeed(1, 'Danilo', 'GOL', { roleTag: 'Herói Eterno · Defesa na Semi', avgRating: 9.2 }),
        pSeed(2, 'Gimenez', 'LD', { avgRating: 8.0 }),
        pSeed(3, 'Thiego', 'ZAG', { goals: 1, avgRating: 8.2 }),
        pSeed(4, 'Neto', 'ZAG', { avgRating: 8.1 }),
        pSeed(6, 'Dener', 'LE', { avgRating: 8.0 }),
        pSeed(5, 'Josimar', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Cléber Santana', 'VOL', { roleTag: 'Capitão Eterno', avgRating: 8.5 }),
        pSeed(10, 'Matheus Biteco', 'MEI', { avgRating: 8.0 }),
        pSeed(7, 'Ananias', 'ATA', { goals: 2, avgRating: 8.3 }),
        pSeed(11, 'Tiaguinho', 'ATA', { goals: 1, avgRating: 8.1 }),
        pSeed(9, 'Bruno Rangel', 'ATA', { goals: 2, avgRating: 8.2 }),
      ],
    },
  ],

  bragantino: [
    {
      id: 'rbb-b-2019',
      competitionName: 'Campeonato Brasileiro Série B',
      shortCompetition: 'Série B 2019',
      year: 2019,
      tier: 'nacional',
      coachName: 'Antônio Carlos Zago',
      formation: '4-2-3-1',
      decisiveScore: 'Campeão com 75 Pontos',
      decisiveVenue: 'Estádio Nabi Abi Chedid, Bragança Paulista',
      campaignRecord: '22V · 9E · 7D · 64 GP · 27 GC',
      historicalNote:
        'Título nacional incontestável que marcou a retomada do clube rumo à elite do Brasileirão.',
      players: [
        pSeed(1, 'Júlio César', 'GOL', { roleTag: 'Capitão', avgRating: 8.1 }),
        pSeed(13, 'Aderlan', 'LD', { assists: 5, avgRating: 7.9 }),
        pSeed(3, 'Léo Ortiz', 'ZAG', { goals: 3, avgRating: 8.3 }),
        pSeed(4, 'Ligger', 'ZAG', { avgRating: 7.9 }),
        pSeed(6, 'Edimar', 'LE', { avgRating: 7.8 }),
        pSeed(5, 'Barreto', 'VOL', { avgRating: 7.9 }),
        pSeed(8, 'Uillian Correia', 'VOL', { avgRating: 7.8 }),
        pSeed(10, 'Claudinho', 'MEI', { roleTag: 'Craque do Campeonato', goals: 10, assists: 11, avgRating: 8.9 }),
        pSeed(7, 'Ytalo', 'ATA', { roleTag: 'Artilheiro', goals: 13, avgRating: 8.4 }),
        pSeed(11, 'Wesley', 'ATA', { goals: 6, avgRating: 8.0 }),
        pSeed(9, 'Matheus Peixoto', 'ATA', { goals: 6, avgRating: 7.9 }),
      ],
    },
  ],
};

function generateDeterministicMembers(
  club: Club,
  seedKey: string,
  year: number,
  isCurrentLike: boolean
): {
  coachName: string;
  formation: FormationId;
  players: ChampionSquadMember[];
} {
  const h = hashCode(`${club.id}:${seedKey}:${year}`);
  const formations: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2'];
  const formation = formations[h % formations.length];
  const coachName = `${COACH_FIRST[h % COACH_FIRST.length]} ${COACH_LAST[(h >> 3) % COACH_LAST.length]}`;

  const baseTemplates: { number: number; position: PlayerPosition }[] = [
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
    { number: 12, position: 'GOL' },
    { number: 14, position: 'ZAG' },
    { number: 16, position: 'MEI' },
    { number: 18, position: 'ATA' },
  ];

  const players: ChampionSquadMember[] = baseTemplates.map((slot, idx) => {
    const ph = hashCode(`${club.id}:${seedKey}:${year}:p:${idx}`);
    const isStarter = idx < 11;
    const useActualClubName = isCurrentLike && club.squad[idx]?.name;
    const name = useActualClubName
      ? club.squad[idx].name
      : `${ERA_FIRST[(ph + idx * 5) % ERA_FIRST.length]} ${ERA_LAST[(ph + idx * 11) % ERA_LAST.length]}`;

    const isAtt = slot.position === 'ATA' || slot.position === 'MEI';
    const goals =
      slot.position === 'GOL'
        ? 0
        : isStarter
        ? idx === 10
          ? 7 + (ph % 6)
          : idx === 7
          ? 4 + (ph % 5)
          : isAtt
          ? 2 + (ph % 4)
          : ph % 2
        : idx >= 13
        ? 1 + (ph % 2)
        : 0;
    const assists =
      slot.position === 'GOL'
        ? 0
        : isStarter
        ? idx === 7
          ? 5 + (ph % 4)
          : idx === 1 || idx === 4 || idx >= 8
          ? 2 + (ph % 4)
          : ph % 2
        : ph % 2;

    const avgRating =
      Math.round(
        ((isStarter ? 7.15 : 6.75) +
          (idx === 10 || idx === 7 ? 0.65 : 0) +
          ((ph % 7) * 0.08)) *
          10
      ) / 10;

    const roleTag =
      idx === 0
        ? 'Goleiro Campeão'
        : idx === 2
        ? 'Capitão'
        : idx === 10
        ? 'Artilheiro'
        : idx === 7
        ? 'Craque da Campanha'
        : isStarter
        ? 'Titular'
        : 'Reserva Utilizado';

    return {
      number: isCurrentLike && club.squad[idx]?.number ? club.squad[idx].number : slot.number,
      name,
      position: isCurrentLike && club.squad[idx]?.position ? club.squad[idx].position : slot.position,
      isStarter,
      roleTag,
      matches: isStarter ? 10 + (ph % 4) : 4 + (ph % 4),
      goals,
      assists,
      avgRating,
      rating: club.rating.ovr + (idx === 10 || idx === 7 ? 2 : 0),
    };
  });

  return { coachName, formation, players };
}

function hydrateCuratedExhibit(club: Club, seed: CuratedTrophySeed): ClubTrophyExhibit {
  const squad: ChampionSquadMember[] = seed.players.map((p, idx) => {
    const isStarter = p.isStarter ?? idx < 11;
    return {
      number: p.number,
      name: p.name,
      position: p.position,
      isStarter,
      roleTag: p.roleTag ?? (isStarter ? 'Titular Campeão' : 'Reserva Campeão'),
      matches: isStarter ? 11 + (idx % 3) : 5 + (idx % 3),
      goals: p.goals ?? 0,
      assists: p.assists ?? 0,
      avgRating: p.avgRating ?? (isStarter ? 7.7 : 7.2),
    };
  });

  const topScorer = [...squad].sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];
  const mvp = [...squad].sort((a, b) => b.avgRating - a.avgRating)[0];

  return {
    id: seed.id,
    clubId: club.id,
    competitionName: seed.competitionName,
    shortCompetition: seed.shortCompetition,
    year: seed.year,
    tier: seed.tier,
    coachName: seed.coachName,
    formation: seed.formation,
    decisiveScore: seed.decisiveScore,
    decisiveVenue: seed.decisiveVenue,
    campaignRecord: seed.campaignRecord,
    historicalNote: seed.historicalNote,
    mvpName: mvp?.name ?? squad[0]?.name ?? club.shortName,
    topScorerName: topScorer?.name ?? club.shortName,
    topScorerGoals: topScorer?.goals ?? 0,
    squad,
    source: 'historico',
  };
}

function normalizeCompKey(shortCompetition: string, competitionName = ''): string {
  const raw = `${shortCompetition} ${competitionName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(19|20)\d{2}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (raw.includes('mundial') || raw.includes('copa rio') || raw.includes('intercontinental')) {
    return 'mundial';
  }
  if (raw.includes('libertadores') && !raw.includes('supercopa')) return 'libertadores';
  if (raw.includes('sul-americana') || raw.includes('sul americana')) return 'sul-americana';
  if (raw.includes('recopa')) return 'recopa';
  if (raw.includes('mercosul')) return 'mercosul';
  if (raw.includes('conmebol') && !raw.includes('master')) return 'conmebol';
  if (raw.includes('taca brasil')) return 'taca-brasil';
  if (raw.includes('brasileirao') || raw.includes('serie a')) return 'brasileirao';
  if (raw.includes('copa do brasil')) return 'copa-do-brasil';
  if (raw.includes('supercopa do brasil') || raw.includes('supercopa rei')) return 'supercopa-brasil';
  if (raw.includes('copa dos campeoes')) return 'copa-dos-campeoes';
  if (raw.includes('serie b')) return 'serie-b';
  if (raw.includes('serie c')) return 'serie-c';
  if (raw.includes('serie d')) return 'serie-d';
  if (raw.includes('rio-sao paulo')) return 'rio-sp';
  if (raw.includes('copa do nordeste')) return 'copa-nordeste';
  if (raw.includes('copa verde')) return 'copa-verde';
  if (raw.includes('sul-minas')) return 'sul-minas';
  if (raw.includes('especial')) return 'estadual-especial';

  return shortCompetition
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(19|20)\d{2}\b/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildCatalogHistoricalExhibits(
  club: Club,
  seenKeys: Set<string>
): ClubTrophyExhibit[] {
  const catalog = CLUB_HISTORICAL_TITLES[club.id];
  if (!catalog || catalog.length === 0) return [];

  const sameStateRival =
    CLUBS.find((c) => c.id !== club.id && c.state === club.state) ??
    CLUBS.find((c) => c.id !== club.id) ??
    club;

  const exhibits: ClubTrophyExhibit[] = [];

  for (const entry of catalog) {
    const compKey = normalizeCompKey(entry.shortCompetition, entry.competitionName);

    for (const year of entry.years) {
      const dedupeKey = `${year}::${compKey}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const era = findEraSquadForYear(club.id, year);
      const hydrated = era
        ? hydrateEraSquad(era, year)
        : (() => {
            const gen = generateDeterministicMembers(club, `${compKey}-${year}`, year, year >= 2024);
            return {
              coachName: gen.coachName,
              formation: gen.formation,
              squad: gen.players,
            };
          })();

      const h = hashCode(`${club.id}:${compKey}:${year}`);
      const topScorer = [...hydrated.squad].sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];
      const mvp = [...hydrated.squad].sort((a, b) => b.avgRating - a.avgRating)[0];

      const isPointsLeague =
        entry.tier === 'nacional' &&
        (entry.shortCompetition.includes('Brasileirão') || entry.shortCompetition.includes('Série')) &&
        year >= 2003;

      const wins = isPointsLeague ? 19 + (h % 6) : entry.tier === 'estadual' ? 9 + (h % 6) : 7 + (h % 5);
      const draws = isPointsLeague ? 8 + (h % 4) : 2 + (h % 3);
      const losses = isPointsLeague ? 5 + (h % 4) : h % 3;
      const gf = wins * 2 + 6 + (h % 8);
      const ga = losses * 2 + 7 + (h % 6);
      const pts = wins * 3 + draws;

      const decisiveScore = isPointsLeague
        ? `Campeão Nacional · ${pts} Pontos`
        : entry.tier === 'estadual'
        ? `${club.shortName} ${(h % 2) + 2} x ${h % 2} ${sameStateRival.shortName}`
        : `${club.shortName} ${1 + (h % 2)} x ${h % 2} Adversário da Final`;

      const campaignRecord = `${wins}V · ${draws}E · ${losses}D · ${gf} GP · ${ga} GC`;

      const historicalNote =
        entry.tier === 'mundial' || entry.tier === 'continental'
          ? `Conquista internacional histórica de ${year} sob o comando de ${hydrated.coachName}, liderada em campo por ${mvp?.name ?? club.shortName} e gols decisivos de ${topScorer?.name ?? club.shortName}.`
          : entry.tier === 'nacional'
          ? `Título nacional oficial de ${year} na galeria do ${club.name}, com campanha consistente (${campaignRecord}) e destaque para ${mvp?.name ?? club.shortName}.`
          : `Título oficial da temporada ${year} levantado em ${entry.venueHint}, eternizando o elenco comandado por ${hydrated.coachName}.`;

      exhibits.push({
        id: `${club.id}-${compKey}-${year}`,
        clubId: club.id,
        competitionName: entry.competitionName,
        shortCompetition: `${entry.shortCompetition} ${year}`,
        year,
        tier: entry.tier,
        coachName: hydrated.coachName,
        formation: hydrated.formation,
        decisiveScore,
        decisiveVenue: entry.venueHint,
        campaignRecord,
        historicalNote,
        mvpName: mvp?.name ?? hydrated.squad[0]?.name ?? club.shortName,
        topScorerName: topScorer?.name ?? club.shortName,
        topScorerGoals: topScorer?.goals ?? 0,
        squad: hydrated.squad,
        source: 'historico',
      });
    }
  }

  return exhibits;
}

function buildGeneratedClubExhibits(club: Club): ClubTrophyExhibit[] {
  const h = hashCode(club.id);
  const exhibits: ClubTrophyExhibit[] = [];

  if (club.isNationalTeam) {
    const wcYearsMap: Record<string, number[]> = {
      sel_bra: [2002, 1994, 1970, 1962, 1958],
      sel_ger: [2014, 1990, 1974, 1954],
      sel_ita: [2006, 1982, 1938, 1934],
      sel_arg: [2022, 1986, 1978],
      sel_fra: [2018, 1998],
      sel_uru: [1950, 1930],
      sel_eng: [1966],
      sel_esp: [2010],
    };
    const wcYears = wcYearsMap[club.id] ?? [];
    wcYears.forEach((yr, idx) => {
      const gen = generateDeterministicMembers(club, `wc-${yr}`, yr, yr >= 2022);
      const scorer = [...gen.players].sort((a, b) => b.goals - a.goals)[0];
      const mvp = [...gen.players].sort((a, b) => b.avgRating - a.avgRating)[0];
      exhibits.push({
        id: `${club.id}-wc-${yr}`,
        clubId: club.id,
        competitionName: 'Copa do Mundo FIFA',
        shortCompetition: `Copa do Mundo ${yr}`,
        year: yr,
        tier: 'mundial',
        coachName: gen.coachName,
        formation: gen.formation,
        decisiveScore: `${club.shortName} Campeã Mundial ${yr}`,
        decisiveVenue: `Final da Copa do Mundo FIFA ${yr}`,
        campaignRecord: `Campanha Histórica Mundial (${6 + (idx % 2)}V · Invicta)`,
        historicalNote: `Conquista histórica da Copa do Mundo FIFA de ${yr} pela ${club.name}, imortalizada na galeria mundial 3D.`,
        mvpName: mvp.name,
        topScorerName: scorer.name,
        topScorerGoals: scorer.goals,
        squad: gen.players,
        source: 'historico',
      });
    });

    const contName =
      club.continent === 'América do Sul'
        ? 'Copa América CONMEBOL'
        : club.continent === 'Europa'
        ? 'Eurocopa UEFA'
        : club.continent === 'América do Norte'
        ? 'Copa Ouro CONCACAF'
        : club.continent === 'África'
        ? 'Copa Africana de Nações'
        : 'Copa da Ásia / OFC';
    const contYear = 2016 + (h % 9);
    const contGen = generateDeterministicMembers(club, `sel-cont-${contYear}`, contYear, contYear >= 2023);
    const cScorer = [...contGen.players].sort((a, b) => b.goals - a.goals)[0];
    const cMvp = [...contGen.players].sort((a, b) => b.avgRating - a.avgRating)[0];
    exhibits.push({
      id: `${club.id}-sel-cont-${contYear}`,
      clubId: club.id,
      competitionName: contName,
      shortCompetition: `${contName.split(' ')[0]} ${contYear}`,
      year: contYear,
      tier: 'continental',
      coachName: contGen.coachName,
      formation: contGen.formation,
      decisiveScore: `${club.shortName} 2 x 1 Finalista`,
      decisiveVenue: `${club.stadium}, ${club.city}`,
      campaignRecord: `5V · 1E · 0D · 12 GP · 3 GC`,
      historicalNote: `Título continental erguido pela ${club.name} em ${contYear}.`,
      mvpName: cMvp.name,
      topScorerName: cScorer.name,
      topScorerGoals: cScorer.goals,
      squad: contGen.players,
      source: 'historico',
    });
    return exhibits;
  }

  if (club.isWorldClub) {
    const countryLabel = club.countryName ?? club.countryCode ?? club.state;
    const leagueLabel = club.leagueName ?? `Liga de ${countryLabel}`;
    const leagueRival =
      CLUBS.find((c) => c.id !== club.id && c.leagueId === club.leagueId) ??
      CLUBS.find((c) => c.id !== club.id && c.countryCode === club.countryCode) ??
      CLUBS.find((c) => c.id !== club.id && c.continent === club.continent) ??
      CLUBS[0];

    const leagueYears = [2019 + (h % 7), 2010 + ((h >> 2) % 8), 1998 + ((h >> 4) % 10)];
    leagueYears.forEach((yr, idx) => {
      const gen = generateDeterministicMembers(club, `world-league-${idx}`, yr, yr >= 2023);
      const wins = 22 + ((h + idx) % 6);
      const draws = 5 + ((h + idx) % 4);
      const losses = 2 + ((h + idx) % 3);
      const scorer = [...gen.players].sort((a, b) => b.goals - a.goals)[0];
      const mvp = [...gen.players].sort((a, b) => b.avgRating - a.avgRating)[0];

      exhibits.push({
        id: `${club.id}-wleague-${yr}-${idx}`,
        clubId: club.id,
        competitionName: leagueLabel,
        shortCompetition: `${leagueLabel} ${yr}`,
        year: yr,
        tier: 'nacional',
        coachName: gen.coachName,
        formation: gen.formation,
        decisiveScore: `${club.shortName} ${2 + (idx % 2)} x 1 ${leagueRival.shortName}`,
        decisiveVenue: `${club.stadium}, ${club.city} (${countryLabel})`,
        campaignRecord: `${wins}V · ${draws}E · ${losses}D · ${wins * 2 + 12} GP · ${losses * 3 + 14} GC`,
        historicalNote: `Campanha histórica de ${yr} em ${countryLabel} que consagrou o ${club.name} diante de sua torcida em ${club.stadium}.`,
        mvpName: mvp.name,
        topScorerName: scorer.name,
        topScorerGoals: scorer.goals,
        squad: gen.players,
        source: 'historico',
      });
    });

    const cupYear = 2015 + ((h >> 3) % 10);
    const cupGen = generateDeterministicMembers(club, 'world-cup', cupYear, false);
    const cupScorer = [...cupGen.players].sort((a, b) => b.goals - a.goals)[0];
    const cupMvp = [...cupGen.players].sort((a, b) => b.avgRating - a.avgRating)[0];
    exhibits.push({
      id: `${club.id}-wcup-${cupYear}`,
      clubId: club.id,
      competitionName: `Copa Nacional de ${countryLabel}`,
      shortCompetition: `Copa ${countryLabel} ${cupYear}`,
      year: cupYear,
      tier: 'regional',
      coachName: cupGen.coachName,
      formation: cupGen.formation,
      decisiveScore: `${club.shortName} 2 x 0 ${leagueRival.shortName}`,
      decisiveVenue: `${club.stadium}, ${club.city}`,
      campaignRecord: `6V · 1E · 0D · 16 GP · 4 GC`,
      historicalNote: `Conquista da Copa Nacional de ${countryLabel} em ${cupYear} sob comando de ${cupGen.coachName}.`,
      mvpName: cupMvp.name,
      topScorerName: cupScorer.name,
      topScorerGoals: cupScorer.goals,
      squad: cupGen.players,
      source: 'historico',
    });

    if (club.rating.ovr >= 78) {
      const contYear = 2012 + ((h >> 5) % 13);
      const contComp =
        club.continent === 'Europa'
          ? 'UEFA Champions League / Liga Europa'
          : club.continent === 'América do Sul'
          ? 'Copa Libertadores da América'
          : club.continent === 'América do Norte'
          ? 'Concacaf Champions Cup'
          : club.continent === 'África'
          ? 'CAF Champions League'
          : club.continent === 'Ásia'
          ? 'AFC Champions League Elite'
          : 'OFC Champions League';
      const contGen = generateDeterministicMembers(club, 'world-cont', contYear, false);
      const contScorer = [...contGen.players].sort((a, b) => b.goals - a.goals)[0];
      const contMvp = [...contGen.players].sort((a, b) => b.avgRating - a.avgRating)[0];

      exhibits.push({
        id: `${club.id}-wcont-${contYear}`,
        clubId: club.id,
        competitionName: contComp,
        shortCompetition: `Continental ${contYear}`,
        year: contYear,
        tier: 'continental',
        coachName: contGen.coachName,
        formation: contGen.formation,
        decisiveScore: `${club.shortName} 2 x 1 ${leagueRival.shortName}`,
        decisiveVenue: `${club.stadium}, ${club.city} (${countryLabel})`,
        campaignRecord: `9V · 3E · 1D · 26 GP · 9 GC`,
        historicalNote: `Noite continental inesquecível de ${contYear} que colocou o ${club.name} no topo do continente.`,
        mvpName: contMvp.name,
        topScorerName: contScorer.name,
        topScorerGoals: contScorer.goals,
        squad: contGen.players,
        source: 'historico',
      });
    }

    return exhibits;
  }

  const stateLabel = STATE_FEDERATION_SHORT[club.state] ?? `Campeonato ${club.state}`;
  const stateComp = COMPETITIONS.find(
    (c) =>
      c.category === 'estadual' &&
      c.stateCode === club.state &&
      (c.stateDivisionLevel ?? 1) === (club.stateDivision ?? 1)
  );
  const sameStateRival =
    CLUBS.find((c) => c.id !== club.id && c.state === club.state) ??
    CLUBS.find((c) => c.id !== club.id) ??
    club;

  const stateDivLevel = club.stateDivision ?? 1;
  const stateTitleName =
    stateDivLevel === 1
      ? stateComp?.name ?? `${stateLabel} Série A`
      : stateComp?.name ?? `${stateLabel} ${stateDivLevel}ª Divisão`;
  const stateShortBase = stateComp?.shortName ?? stateLabel;

  // Multi-era State / State-Division titles (2-4 eras depending on club prestige)
  const eraCount = club.rating.ovr >= 73 ? 3 : club.rating.ovr >= 66 ? 2 : 2;
  const stateBaseYears = [
    2018 + (h % 7),
    2004 + ((h >> 2) % 10),
    1988 + ((h >> 4) % 12),
  ].slice(0, eraCount);

  stateBaseYears.forEach((yr, idx) => {
    const gen = generateDeterministicMembers(club, `state-title-${idx}`, yr, yr >= 2023);
    const wins = 8 + ((h + idx) % 5);
    const draws = 2 + ((h + idx) % 3);
    const losses = (h + idx) % 3;
    const scoreDiff = 1 + ((h + idx) % 2);
    const scorer = [...gen.players].sort((a, b) => b.goals - a.goals)[0];
    const mvp = [...gen.players].sort((a, b) => b.avgRating - a.avgRating)[0];

    exhibits.push({
      id: `${club.id}-est-${yr}-${idx}`,
      clubId: club.id,
      competitionName: stateTitleName,
      shortCompetition: `${stateShortBase} ${yr}`,
      year: yr,
      tier: 'estadual',
      coachName: gen.coachName,
      formation: gen.formation,
      decisiveScore: `${club.shortName} ${scoreDiff + 1} x ${scoreDiff} ${sameStateRival.shortName}`,
      decisiveVenue: `${club.stadium}, ${club.city} (${club.state})`,
      campaignRecord: `${wins}V · ${draws}E · ${losses}D · ${wins * 2 + 4} GP · ${losses * 3 + 5} GC`,
      historicalNote: `Campanha marcante da temporada ${yr} em ${club.city} (${club.state}) que levantou a taça diante da torcida em ${club.stadium} contra ${sameStateRival.name}.`,
      mvpName: mvp.name,
      topScorerName: scorer.name,
      topScorerGoals: scorer.goals,
      squad: gen.players,
      source: 'historico',
    });
  });

  // National Division / Access Cup title
  const curated = CURATED_CLUB_TROPHIES[club.id] ?? [];
  const hasCuratedNacional = curated.some((c) => c.tier === 'nacional');
  if (!hasCuratedNacional && club.nationalDivision && club.nationalDivision !== 'sem_divisao') {
    const divYear = 2006 + ((h >> 2) % 18);
    const natName =
      club.nationalDivision === 'A'
        ? 'Torneio Nacional / Copa dos Campeões'
        : club.nationalDivision === 'B'
        ? 'Campeonato Brasileiro Série B'
        : club.nationalDivision === 'C'
        ? 'Campeonato Brasileiro Série C'
        : 'Campeonato Brasileiro Série D';
    const natShort =
      club.nationalDivision === 'A'
        ? `Taça Nacional ${divYear}`
        : `Série ${club.nationalDivision} ${divYear}`;
    const natGen = generateDeterministicMembers(club, 'nat-title', divYear, false);
    const natScorer = [...natGen.players].sort((a, b) => b.goals - a.goals)[0];
    const natMvp = [...natGen.players].sort((a, b) => b.avgRating - a.avgRating)[0];
    const rivalAway =
      CLUBS.find((c) => c.id !== club.id && !c.isWorldClub && c.nationalDivision === club.nationalDivision) ?? sameStateRival;

    exhibits.push({
      id: `${club.id}-nat-${divYear}`,
      clubId: club.id,
      competitionName: natName,
      shortCompetition: natShort,
      year: divYear,
      tier: 'nacional',
      coachName: natGen.coachName,
      formation: natGen.formation,
      decisiveScore: `${club.shortName} 2 x 0 ${rivalAway.shortName}`,
      decisiveVenue: `${club.stadium}, ${club.city}`,
      campaignRecord: `13V · 5E · 3D · 34 GP · 16 GC`,
      historicalNote: `Conquista nacional de ${divYear} que projetou o ${club.name} no cenário brasileiro sob comando de ${natGen.coachName}.`,
      mvpName: natMvp.name,
      topScorerName: natScorer.name,
      topScorerGoals: natScorer.goals,
      squad: natGen.players,
      source: 'historico',
    });
  }

  // Regional / State Cup title across eras (Copa Estadual / Taça Regional)
  const cupYears = [2011 + ((h >> 3) % 12), 1995 + ((h >> 5) % 10)];
  cupYears.forEach((cupYear, idx) => {
    const cupName = idx === 0 ? `Copa ${club.state} Oficial` : `Taça Regional ${club.state}`;
    const cupGen = generateDeterministicMembers(club, `reg-cup-${idx}`, cupYear, false);
    const cupScorer = [...cupGen.players].sort((a, b) => b.goals - a.goals)[0];
    const cupMvp = [...cupGen.players].sort((a, b) => b.avgRating - a.avgRating)[0];

    exhibits.push({
      id: `${club.id}-reg-${cupYear}-${idx}`,
      clubId: club.id,
      competitionName: cupName,
      shortCompetition: idx === 0 ? `Copa ${club.state} ${cupYear}` : `Taça ${club.state} ${cupYear}`,
      year: cupYear,
      tier: 'regional',
      coachName: cupGen.coachName,
      formation: cupGen.formation,
      decisiveScore: `${club.shortName} ${1 + (idx % 2)} x 0 ${sameStateRival.shortName}`,
      decisiveVenue: `${club.stadium}, ${club.city}`,
      campaignRecord: `6V · 2E · 0D · 15 GP · 4 GC (Invicto)`,
      historicalNote: `Título regional invicto de ${cupYear} celebrado em ${club.city}, garantindo calendário e vaga em torneios nacionais.`,
      mvpName: cupMvp.name,
      topScorerName: cupScorer.name,
      topScorerGoals: cupScorer.goals,
      squad: cupGen.players,
      source: 'historico',
    });
  });

  return exhibits;
}

const STATIC_MUSEUM_CACHE = new Map<string, ClubTrophyExhibit[]>();

const TIER_WEIGHT: Record<TrophyTier, number> = {
  mundial: 5,
  continental: 4,
  nacional: 3,
  regional: 2,
  estadual: 1,
};

function getStaticHistoricalExhibits(club: Club): ClubTrophyExhibit[] {
  const cached = STATIC_MUSEUM_CACHE.get(club.id);
  if (cached) return cached;

  const exhibits: ClubTrophyExhibit[] = [];
  const seenKeys = new Set<string>();

  // 1. Curated iconic finals with exact match-day squads
  const curatedSeeds = CURATED_CLUB_TROPHIES[club.id] ?? [];
  curatedSeeds.forEach((seed) => {
    const key = `${seed.year}::${normalizeCompKey(seed.shortCompetition, seed.competitionName)}`;
    seenKeys.add(key);
    exhibits.push(hydrateCuratedExhibit(club, seed));
  });

  // 2. Complete catalogued official title history (all national/intl + state titles by year)
  if (CLUB_HISTORICAL_TITLES[club.id]) {
    const fullHistory = buildCatalogHistoricalExhibits(club, seenKeys);
    exhibits.push(...fullHistory);
  } else {
    // 3. Multi-era generated historical cabinet for clubs outside main historical catalog
    const generated = buildGeneratedClubExhibits(club);
    generated.forEach((g) => {
      const key = `${g.year}::${normalizeCompKey(g.shortCompetition, g.competitionName)}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        exhibits.push(g);
      }
    });
  }

  exhibits.sort((a, b) => b.year - a.year || TIER_WEIGHT[b.tier] - TIER_WEIGHT[a.tier]);
  STATIC_MUSEUM_CACHE.set(club.id, exhibits);
  return exhibits;
}

export function getClubTrophyMuseum(
  club: Club,
  career: CareerState | null,
  seasonStates: Record<string, CompetitionSeasonState>,
  championshipWinners: import('../types/football').ChampionshipWinnerRecord[] = []
): ClubTrophyExhibit[] {
  const dynamicExhibits: ClubTrophyExhibit[] = [];

  // 1. Career mode conquered trophies for this club
  if (career && career.clubId === club.id && career.trophies.length > 0) {
    career.trophies.forEach((tr, idx) => {
      const snapshot =
        tr.squadSnapshot && tr.squadSnapshot.length > 0
          ? tr.squadSnapshot
          : buildChampionSquadSnapshot(career.squad);
      const topScorer = [...snapshot].sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];
      const mvp = [...snapshot].sort((a, b) => b.avgRating - a.avgRating)[0];
      const isState =
        tr.competitionName.toLowerCase().includes('paulist') ||
        tr.competitionName.toLowerCase().includes('carioca') ||
        tr.competitionName.toLowerCase().includes('mineiro') ||
        tr.competitionName.toLowerCase().includes('gauch') ||
        tr.competitionName.toLowerCase().includes('estadual') ||
        tr.competitionName.toLowerCase().includes('1ª') ||
        tr.competitionName.toLowerCase().includes('2ª') ||
        tr.competitionName.toLowerCase().includes('3ª');

      dynamicExhibits.push({
        id: `career-trophy-${club.id}-${tr.seasonYear}-${idx}`,
        clubId: club.id,
        competitionName: tr.competitionName,
        shortCompetition: `${tr.competitionName} ${tr.seasonYear}`,
        year: tr.seasonYear,
        tier: isState ? 'estadual' : 'nacional',
        coachName: tr.coachName ?? career.managerName,
        formation: tr.formation ?? career.tactics.formation,
        decisiveScore: tr.decisiveScore ?? `Campeão Oficial ${tr.seasonYear}`,
        decisiveVenue: `${club.stadium}, ${club.city}`,
        campaignRecord: tr.campaignRecord ?? `Título conquistado no Modo Carreira`,
        historicalNote: `Troféu conquistado sob o comando de ${tr.coachName ?? career.managerName} no Modo Carreira Mundial 26, imortalizando o elenco campeão de ${tr.seasonYear}.`,
        mvpName: mvp?.name ?? snapshot[0]?.name ?? club.shortName,
        topScorerName: topScorer?.name ?? club.shortName,
        topScorerGoals: topScorer?.goals ?? 0,
        squad: snapshot,
        source: 'carreira',
      });
    });
  }

  // 2. Permanent Championship Mode winners archive (every edition & winning club)
  const recordedCompIds = new Set<string>();
  championshipWinners
    .filter((w) => w.winnerClubId === club.id)
    .forEach((w) => {
      recordedCompIds.add(w.competitionId);
      const snapshot =
        w.squadSnapshot && w.squadSnapshot.length > 0
          ? w.squadSnapshot
          : buildChampionSquadSnapshot(club.squad);
      const topScorer = [...snapshot].sort((a, b) => b.goals - a.goals || b.avgRating - a.avgRating)[0];
      const mvp = [...snapshot].sort((a, b) => b.avgRating - a.avgRating)[0];
      const runnerUp = w.runnerUpClubId ? CLUBS_BY_ID[w.runnerUpClubId] : null;

      dynamicExhibits.push({
        id: `champ-archive-${w.id}`,
        clubId: club.id,
        competitionName: w.competitionName,
        shortCompetition: `${w.shortName} ${w.editionYear}`,
        year: w.editionYear,
        tier: w.tier,
        coachName: w.coachName || 'Comissão Técnica Campeã',
        formation: w.formation || '4-3-3',
        decisiveScore: w.decisiveScore,
        decisiveVenue: `${club.stadium}, ${club.city}`,
        campaignRecord: w.campaignRecord,
        historicalNote: runnerUp
          ? `Título oficial do Modo Campeonato (${w.editionYear}) erguido pelo ${club.name} superando o ${runnerUp.name}, eternizando esta equipe vencedora no museu.`
          : `Título oficial do Modo Campeonato (${w.editionYear}) conquistado pelo ${club.name}, com todo o elenco campeão eternizado no museu.`,
        mvpName: mvp?.name ?? snapshot[0]?.name ?? club.shortName,
        topScorerName: topScorer?.name ?? club.shortName,
        topScorerGoals: topScorer?.goals ?? 0,
        squad: snapshot,
        source: 'campeonato',
      });
    });

  // 3. Active Championship mode conquered trophies in seasonStates (fallback if not yet in archive)
  Object.entries(seasonStates).forEach(([compId, st]) => {
    if (st.championId !== club.id || recordedCompIds.has(compId)) return;
    const comp = COMPETITIONS_BY_ID[compId];
    if (!comp) return;
    const row = st.standings.find((r) => r.clubId === club.id);
    const snapshot = buildChampionSquadSnapshot(club.squad);
    const topScorer = [...snapshot].sort((a, b) => b.goals - a.goals)[0];
    const mvp = [...snapshot].sort((a, b) => b.avgRating - a.avgRating)[0];
    const tier: TrophyTier =
      comp.category === 'internacional'
        ? comp.id.includes('world') || comp.id.includes('intercontinental') || comp.id.includes('copa_do_mundo')
          ? 'mundial'
          : 'continental'
        : comp.category === 'estadual'
        ? 'estadual'
        : 'nacional';
    dynamicExhibits.push({
      id: `comp-trophy-${club.id}-${compId}`,
      clubId: club.id,
      competitionName: comp.name,
      shortCompetition: `${comp.shortName} 2026`,
      year: 2026,
      tier,
      coachName: 'Comissão Técnica 2026',
      formation: '4-3-3',
      decisiveScore: row ? `${row.points} pontos · ${row.won} vitórias` : 'Campeão do Torneio',
      decisiveVenue: `${club.stadium}, ${club.city}`,
      campaignRecord: row
        ? `${row.won}V · ${row.drawn}E · ${row.lost}D · ${row.gf} GP · ${row.ga} GC`
        : 'Campeão da Edição 2026',
      historicalNote: `Taça erguida no Modo Campeonato com a equipe vencedora de ${club.name}.`,
      mvpName: mvp?.name ?? club.shortName,
      topScorerName: topScorer?.name ?? club.shortName,
      topScorerGoals: topScorer?.goals ?? 0,
      squad: snapshot,
      source: 'campeonato',
    });
  });

  const staticExhibits = getStaticHistoricalExhibits(club);
  const combined = [...dynamicExhibits, ...staticExhibits];

  return combined.sort((a, b) => {
    if (a.source !== 'historico' && b.source === 'historico') return -1;
    if (a.source === 'historico' && b.source !== 'historico') return 1;
    return b.year - a.year || TIER_WEIGHT[b.tier] - TIER_WEIGHT[a.tier];
  });
}

export function getClubTrophyCount(
  clubId: string,
  career: CareerState | null,
  seasonStates: Record<string, CompetitionSeasonState>,
  championshipWinners: import('../types/football').ChampionshipWinnerRecord[] = []
): number {
  const club = CLUBS_BY_ID[clubId];
  if (!club) return 0;
  let count = getStaticHistoricalExhibits(club).length;
  if (career && career.clubId === clubId) {
    count += career.trophies.length;
  }
  const recordedCompIds = new Set<string>();
  for (const w of championshipWinners) {
    if (w.winnerClubId === clubId) {
      count += 1;
      recordedCompIds.add(w.competitionId);
    }
  }
  for (const [compId, st] of Object.entries(seasonStates)) {
    if (st.championId === clubId && !recordedCompIds.has(compId) && COMPETITIONS_BY_ID[compId]) {
      count += 1;
    }
  }
  return count;
}

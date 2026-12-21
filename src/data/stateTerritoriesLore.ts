import { Club } from '../types/football';

export interface StateSubRegion {
  name: string;
  cities: string;
  character: string;
}

export interface StateRivalryLore {
  id: string;
  name: string;
  clubAId: string;
  clubBId: string;
  city: string;
  epicenterStadium: string;
  establishedYear: number;
  intensityLabel: string;
  lore: string;
  coords: [number, number];
}

export interface StateTerritoryLore {
  stateCode: string;
  territoryTitle: string;
  footballIdentity: string;
  corridorLabel: string;
  corridorCoords: [number, number][];
  subRegions: StateSubRegion[];
  rivalries: StateRivalryLore[];
}

// Coordenadas reais [lat, lon] das cidades-sede do futebol brasileiro
export const CITY_COORDS: Record<string, [number, number]> = {
  // SP
  'São Paulo': [-23.55, -46.63],
  'Santos': [-23.96, -46.33],
  'Bragança Paulista': [-22.95, -46.54],
  'Mirassol': [-20.82, -49.52],
  'Novo Horizonte': [-21.47, -49.23],
  'Campinas': [-22.91, -47.06],
  'Itu': [-23.26, -47.3],
  'São Bernardo do Campo': [-23.71, -46.55],
  'Ribeirão Preto': [-21.17, -47.81],
  'Diadema': [-23.69, -46.62],
  'Limeira': [-22.56, -47.4],
  'Araraquara': [-21.79, -48.18],
  'Bauru': [-22.32, -49.07],
  'Rio Claro': [-22.41, -47.56],
  // RJ
  'Rio de Janeiro': [-22.91, -43.21],
  'Volta Redonda': [-22.52, -44.1],
  'Nova Iguaçu': [-22.76, -43.45],
  'Saquarema': [-22.92, -42.51],
  // MG
  'Belo Horizonte': [-19.92, -43.94],
  'Tombos': [-20.91, -42.03],
  'São João del-Rei': [-21.14, -44.26],
  'Pouso Alegre': [-22.23, -45.94],
  'Uberlândia': [-18.92, -48.28],
  'Nova Lima': [-19.99, -43.85],
  // ES
  'Vitória': [-20.32, -40.34],
  'Cariacica': [-20.26, -40.42],
  'Águia Branca': [-18.98, -40.74],
  // RS
  'Porto Alegre': [-30.03, -51.23],
  'Caxias do Sul': [-29.17, -51.18],
  'Erechim': [-27.63, -52.27],
  'Pelotas': [-31.77, -52.34],
  'Novo Hamburgo': [-29.68, -51.13],
  // PR
  'Curitiba': [-25.43, -49.27],
  'Ponta Grossa': [-25.09, -50.16],
  'Londrina': [-23.31, -51.16],
  'Maringá': [-23.42, -51.94],
  'Cascavel': [-24.96, -53.46],
  // SC
  'Florianópolis': [-27.59, -48.55],
  'Criciúma': [-28.68, -49.37],
  'Chapecó': [-27.1, -52.62],
  'Brusque': [-27.1, -48.92],
  'Joinville': [-26.3, -48.85],
  'Balneário Camboriú': [-26.99, -48.63],
  // BA
  'Salvador': [-12.97, -38.51],
  'Riachão do Jacuípe': [-11.81, -39.39],
  'Juazeiro': [-9.41, -40.5],
  'Feira de Santana': [-12.27, -38.97],
  'Alagoinhas': [-12.14, -38.42],
  // PE
  'Recife': [-8.05, -34.88],
  'Camaragibe': [-8.02, -34.98],
  'Petrolina': [-9.39, -40.5],
  'Caruaru': [-8.28, -35.97],
  // CE
  'Fortaleza': [-3.73, -38.52],
  'Iguatu': [-6.36, -39.3],
  // GO
  'Goiânia': [-16.68, -49.26],
  'Aparecida de Goiânia': [-16.82, -49.24],
  'Anápolis': [-16.33, -48.95],
  'Catalão': [-18.17, -47.95],
  'Goiatuba': [-18.01, -49.35],
  // PA
  'Belém': [-1.46, -48.5],
  'Marabá': [-5.37, -49.12],
  // AL
  'Maceió': [-9.65, -35.71],
  'Arapiraca': [-9.75, -36.66],
  'Murici': [-9.31, -35.94],
  // RN
  'Natal': [-5.79, -35.21],
  'Mossoró': [-5.19, -37.34],
  // PB
  'João Pessoa': [-7.12, -34.86],
  'Sousa': [-6.76, -38.23],
  'Campina Grande': [-7.23, -35.88],
  // MA
  'São Luís': [-2.53, -44.3],
  'Imperatriz': [-5.53, -47.49],
  // SE
  'Aracaju': [-10.95, -37.07],
  'Itabaiana': [-10.69, -37.43],
  'Lagarto': [-10.92, -37.65],
  // PI
  'Altos': [-5.04, -42.46],
  'Teresina': [-5.09, -42.8],
  'Parnaíba': [-2.91, -41.78],
  // AM
  'Manaus': [-3.12, -60.02],
  // MT
  'Cuiabá': [-15.6, -56.1],
  'Lucas do Rio Verde': [-13.05, -55.91],
  'Rondonópolis': [-16.47, -54.64],
  // MS
  'Campo Grande': [-20.47, -54.62],
  'Costa Rica': [-18.54, -53.13],
  'Dourados': [-22.22, -54.81],
  'Aquidauana': [-20.47, -55.79],
  // DF
  'Taguatinga': [-15.83, -48.06],
  'Gama': [-16.02, -48.06],
  'Brasília': [-15.79, -47.88],
  'Ceilândia': [-15.82, -48.11],
  // TO
  'Tocantinópolis': [-6.33, -47.42],
  'Palmas': [-10.18, -48.33],
  'Araguaína': [-7.19, -48.21],
  // AC
  'Rio Branco': [-9.97, -67.81],
  'Porto Acre': [-9.59, -67.53],
  // RO
  'Porto Velho': [-8.76, -63.9],
  'Ji-Paraná': [-10.88, -61.95],
  'Vilhena': [-12.74, -60.15],
  // RR
  'Boa Vista': [2.82, -60.67],
  // AP
  'Macapá': [0.03, -51.07],
  'Santana': [-0.06, -51.18],
};

// Deslocamentos sutis por bairro/sede dentro da mesma cidade para evitar sobreposição no mapa
const CLUB_COORD_OFFSETS: Record<string, [number, number]> = {
  flamengo: [-0.08, -0.05],
  fluminense: [-0.02, 0.08],
  botafogo: [0.09, -0.04],
  vasco: [0.05, 0.12],
  corinthians: [0.14, 0.16],
  palmeiras: [0.12, -0.14],
  saopaulo: [-0.14, -0.12],
  portuguesa: [0.04, 0.02],
  atleticomg: [0.14, -0.12],
  cruzeiro: [-0.14, -0.14],
  americamg: [0.02, 0.14],
  internacional: [-0.14, -0.08],
  gremio: [0.14, 0.08],
  bahia: [0.12, -0.1],
  vitoria: [-0.12, 0.12],
  athleticopr: [-0.12, -0.08],
  coritiba: [0.12, 0.1],
  avai: [-0.12, 0.06],
  figueirense: [0.09, -0.12],
  sport: [-0.1, -0.08],
  nautico: [0.1, -0.06],
  santacruz: [0.08, 0.12],
  fortaleza: [0.1, 0.08],
  ceara: [-0.1, -0.08],
  goias: [0.12, -0.1],
  atleticogo: [-0.12, -0.08],
  vilanovago: [0.04, 0.14],
  paysandu: [-0.14, -0.06],
  remo: [0.12, 0.08],
  crb: [0.08, 0.06],
  csa: [-0.1, -0.06],
  abc: [0.1, -0.08],
  americarn: [-0.1, 0.08],
  treze: [0.08, -0.08],
  campinense: [-0.08, 0.08],
  sampaiocorrea: [0.1, -0.08],
  motoclub: [-0.1, 0.08],
  confianca: [0.08, 0.06],
  sergipe: [-0.08, -0.08],
  amazonas: [0.12, -0.08],
  manaus: [-0.12, 0.08],
  cuiaba: [0.12, -0.1],
  mixto: [-0.12, 0.1],
};

export function resolveClubGeoCoords(
  club: Club,
  fallbackCenter: [number, number],
  indexInCity = 0,
  totalInCity = 1
): [number, number] {
  if (typeof club.lat === 'number' && typeof club.lng === 'number') {
    return [club.lat, club.lng];
  }
  const base = CITY_COORDS[club.city] ?? fallbackCenter;
  const presetOffset = CLUB_COORD_OFFSETS[club.id];
  if (presetOffset) {
    return [base[0] + presetOffset[0], base[1] + presetOffset[1]];
  }
  if (totalInCity <= 1) return base;
  const angle = (indexInCity / totalInCity) * Math.PI * 2;
  const radius = 0.16;
  return [base[0] + Math.sin(angle) * radius, base[1] + Math.cos(angle) * radius];
}

export const STATE_TERRITORIES_LORE: Record<string, StateTerritoryLore> = {
  SP: {
    stateCode: 'SP',
    territoryTitle: 'Eixo Metropolitano & Interior Paulista',
    footballIdentity:
      'Maior polo de clubes do país, unindo os gigantes da capital e do litoral às tradicionais forças do interior canavieiro e industrial.',
    corridorLabel: 'Rota Anhanguera–Bandeirantes–Imigrantes',
    corridorCoords: [
      [-23.96, -46.33],
      [-23.55, -46.63],
      [-22.91, -47.06],
      [-21.79, -48.18],
      [-21.17, -47.81],
    ],
    subRegions: [
      {
        name: 'Grande São Paulo & ABC',
        cities: 'São Paulo · São Bernardo · Diadema',
        character: 'Concentra Itaquera, Barra Funda, Morumbi e o cinturão industrial do ABC.',
      },
      {
        name: 'Baixada Santista & Região Bragantina',
        cities: 'Santos · Bragança Paulista',
        character: 'Berço da Vila Belmiro e dos projetos modernos de formação e velocidade.',
      },
      {
        name: 'Interior Paulista & Alta Araraquarense',
        cities: 'Campinas · Ribeirão Preto · Araraquara · Mirassol',
        character: 'Sede do Dérbi Campineiro, do Come-Fogo e de campanhas históricas na elite.',
      },
    ],
    rivalries: [
      {
        id: 'sp_derby_paulista',
        name: 'Derby Paulista',
        clubAId: 'corinthians',
        clubBId: 'palmeiras',
        city: 'São Paulo',
        epicenterStadium: 'Neo Química Arena / Allianz Parque',
        establishedYear: 1917,
        intensityLabel: 'Clássico Secular',
        lore: 'Disputado desde 1917 entre Zona Leste e Zona Oeste, é considerado um dos maiores dérbis do futebol mundial, marcado por viradas épicas e finais de campeonato.',
        coords: [-23.54, -46.56],
      },
      {
        id: 'sp_san_sao',
        name: 'San-São (Serra & Litoral)',
        clubAId: 'santos',
        clubBId: 'saopaulo',
        city: 'Santos / São Paulo',
        epicenterStadium: 'Vila Belmiro / MorumBIS',
        establishedYear: 1930,
        intensityLabel: 'Duelo de Tradição',
        lore: 'Conecta o litoral santista à capital pela Serra do Mar, colocando frente a frente a escola ofensiva dos Meninos da Vila e a mística tricolor.',
        coords: [-23.76, -46.47],
      },
      {
        id: 'sp_derbi_campineiro',
        name: 'Dérbi Campineiro',
        clubAId: 'guarani',
        clubBId: 'pontepreta',
        city: 'Campinas',
        epicenterStadium: 'Brinco de Ouro / Moisés Lucarelli',
        establishedYear: 1912,
        intensityLabel: 'Maior Clássico do Interior',
        lore: 'Centenário confronto em Campinas que divide bairros inteiros desde 1912, simbolizando a força futebolística do interior paulista.',
        coords: [-22.91, -47.06],
      },
    ],
  },
  RJ: {
    stateCode: 'RJ',
    territoryTitle: 'Baía de Guanabara, Baixada & Região dos Lagos',
    footballIdentity:
      'Território dos grandes clássicos cariocas nascidos entre o mar, o Maracanã e os subúrbios ferroviários, além da força siderúrgica do Sul Fluminense.',
    corridorLabel: 'Eixo Guanabara–Dutra–Lagos',
    corridorCoords: [
      [-22.52, -44.1],
      [-22.76, -43.45],
      [-22.91, -43.21],
      [-22.92, -42.51],
    ],
    subRegions: [
      {
        name: 'Capital & Subúrbio Ferroviário',
        cities: 'Maracanã · São Januário · Engenhão · Laranjeiras',
        character: 'Quatro gigantes históricos separados por poucos quilômetros e unidos pela mística do Maracanã.',
      },
      {
        name: 'Vale do Paraíba & Baixada',
        cities: 'Volta Redonda · Nova Iguaçu',
        character: 'Polo formador de atletas e palco de decisões estaduais no Raulino de Oliveira.',
      },
      {
        name: 'Região dos Lagos',
        cities: 'Saquarema',
        character: 'Casa do Boavista e do Sampaio Corrêa-RJ junto ao litoral atlântico.',
      },
    ],
    rivalries: [
      {
        id: 'rj_fla_flu',
        name: 'Fla-Flu',
        clubAId: 'flamengo',
        clubBId: 'fluminense',
        city: 'Rio de Janeiro',
        epicenterStadium: 'Maracanã',
        establishedYear: 1912,
        intensityLabel: 'O Clássico das Multidões',
        lore: 'Batizado por Mário Filho e imortalizado nas crônicas de Nelson Rodrigues, detém o recorde mundial de público entre clubes no Maracanã.',
        coords: [-22.92, -43.22],
      },
      {
        id: 'rj_milhoes',
        name: 'Clássico dos Milhões',
        clubAId: 'flamengo',
        clubBId: 'vasco',
        city: 'Rio de Janeiro',
        epicenterStadium: 'Maracanã / São Januário',
        establishedYear: 1923,
        intensityLabel: 'Rivalidade Popular',
        lore: 'Encontro das duas maiores torcidas do Rio de Janeiro, originado nas regatas da Guanabara antes de incendiar os gramados cariocas.',
        coords: [-22.88, -43.23],
      },
      {
        id: 'rj_vovo',
        name: 'Clássico Vovô',
        clubAId: 'botafogo',
        clubBId: 'fluminense',
        city: 'Rio de Janeiro',
        epicenterStadium: 'Nilton Santos / Maracanã',
        establishedYear: 1905,
        intensityLabel: 'Decano do Brasil',
        lore: 'Mais antigo clássico em atividade no futebol brasileiro, disputado ininterruptamente desde 1905 entre General Severiano e Laranjeiras.',
        coords: [-22.93, -43.19],
      },
    ],
  },
  MG: {
    stateCode: 'MG',
    territoryTitle: 'Serras da Capital, Zona da Mata & Triângulo',
    footballIdentity:
      'Estado de estádios monumentais como Mineirão e Arena MRV, somando o clássico mineiro da capital às tradições de São João del-Rei, Uberlândia e Sul de Minas.',
    corridorLabel: 'Corredor Pampulha–Vertentes–Triângulo',
    corridorCoords: [
      [-18.92, -48.28],
      [-19.92, -43.94],
      [-21.14, -44.26],
      [-20.91, -42.03],
    ],
    subRegions: [
      {
        name: 'Região Metropolitana de BH',
        cities: 'Belo Horizonte · Nova Lima',
        character: 'Pampulha, Horto, Califórnia e o histórico Alçapão do Bonfim em Nova Lima.',
      },
      {
        name: 'Campo das Vertentes & Zona da Mata',
        cities: 'São João del-Rei · Tombos',
        character: 'Clubes estruturados que representam o interior mineiro nas divisões nacionais.',
      },
      {
        name: 'Triângulo & Sul de Minas',
        cities: 'Uberlândia · Pouso Alegre',
        character: 'Gigante Parque do Sabiá e o futebol pulsante do sul montanhoso.',
      },
    ],
    rivalries: [
      {
        id: 'mg_superclassico',
        name: 'Superclássico Mineiro',
        clubAId: 'atleticomg',
        clubBId: 'cruzeiro',
        city: 'Belo Horizonte',
        epicenterStadium: 'Mineirão / Arena MRV',
        establishedYear: 1921,
        intensityLabel: 'Clássico Centenário',
        lore: 'Divide Minas Gerais desde 1921 entre o alvinegro de Lourdes e o celeste do Barro Preto, com capítulos decisivos no Brasileirão e Copa do Brasil.',
        coords: [-19.89, -43.96],
      },
      {
        id: 'mg_coelho_galo',
        name: 'Clássico das Multidões BH',
        clubAId: 'atleticomg',
        clubBId: 'americamg',
        city: 'Belo Horizonte',
        epicenterStadium: 'Independência / Arena MRV',
        establishedYear: 1913,
        intensityLabel: 'Tradição Centenária',
        lore: 'Rivalidade pioneira do futebol de Belo Horizonte nascida nos primeiros campeonatos da cidade, marcada pelo decacampeonato americano e duelos no Horto.',
        coords: [-19.91, -43.91],
      },
    ],
  },
  RS: {
    stateCode: 'RS',
    territoryTitle: 'Guaíba, Serra Gaúcha & Zona Sul',
    footballIdentity:
      'Terra da fronteira e das arquibancadas incandescentes, onde o Gre-Nal dita o ritmo cultural do estado e a Serra Gaúcha sustenta o clássico Ca-Ju.',
    corridorLabel: 'Corredor Pelotas–Guaíba–Serra–Alto Uruguai',
    corridorCoords: [
      [-31.77, -52.34],
      [-30.03, -51.23],
      [-29.17, -51.18],
      [-27.63, -52.27],
    ],
    subRegions: [
      {
        name: 'Porto Alegre & Vale dos Sinos',
        cities: 'Porto Alegre · Novo Hamburgo',
        character: 'Beira-Rio às margens do Guaíba, Arena no Humaitá e o clássico Passo d’Areia.',
      },
      {
        name: 'Serra Gaúcha & Alto Uruguai',
        cities: 'Caxias do Sul · Erechim',
        character: 'Alfredo Jaconi com sua famosa neblina serrana, Centenário e Colosso da Lagoa.',
      },
      {
        name: 'Zona Sul',
        cities: 'Pelotas',
        character: 'Tradição centenária da Baixada e da torcida Xavante no Bento Freitas.',
      },
    ],
    rivalries: [
      {
        id: 'rs_grenal',
        name: 'Gre-Nal',
        clubAId: 'gremio',
        clubBId: 'internacional',
        city: 'Porto Alegre',
        epicenterStadium: 'Beira-Rio / Arena do Grêmio',
        establishedYear: 1909,
        intensityLabel: 'Rivalidade Polarizada',
        lore: 'Mais do que um clássico, é uma divisão cultural do Rio Grande do Sul desde 1909, famosa pela intensidade tática e entregas até o último minuto.',
        coords: [-30.03, -51.22],
      },
      {
        id: 'rs_caju',
        name: 'Clássico Ca-Ju',
        clubAId: 'caxias',
        clubBId: 'juventude',
        city: 'Caxias do Sul',
        epicenterStadium: 'Alfredo Jaconi / Centenário',
        establishedYear: 1935,
        intensityLabel: 'Dérbi da Serra',
        lore: 'Confronto grená e alviverde que mobiliza a Serra Gaúcha desde os anos 1930, frequentemente sob frio intenso e neblina.',
        coords: [-29.17, -51.18],
      },
    ],
  },
  BA: {
    stateCode: 'BA',
    territoryTitle: 'Baía de Todos-os-Santos & Sertão do São Francisco',
    footballIdentity:
      'Ritmo de tambores, ladeiras históricas e o Ba-Vi que para Salvador, somados às equipes combativas do recôncavo, sisal e vale são-franciscano.',
    corridorLabel: 'Eixo Recôncavo–Feira–São Francisco',
    corridorCoords: [
      [-12.97, -38.51],
      [-12.27, -38.97],
      [-11.81, -39.39],
      [-9.41, -40.5],
    ],
    subRegions: [
      {
        name: 'Salvador & Recôncavo',
        cities: 'Salvador · Alagoinhas',
        character: 'Fonte Nova no Dique do Tororó, Barradão na Toca do Leão e o Carneirão.',
      },
      {
        name: 'Portal do Sertão & Vale do Jacuípe',
        cities: 'Feira de Santana · Riachão do Jacuípe',
        character: 'Pólo interiorano em crescimento com campanhas fortes no Baianão.',
      },
      {
        name: 'Vale do São Francisco',
        cities: 'Juazeiro',
        character: 'Futebol aguerrido às margens do Velho Chico no Adauto Moraes.',
      },
    ],
    rivalries: [
      {
        id: 'ba_bavi',
        name: 'Ba-Vi',
        clubAId: 'bahia',
        clubBId: 'vitoria',
        city: 'Salvador',
        epicenterStadium: 'Arena Fonte Nova / Barradão',
        establishedYear: 1932,
        intensityLabel: 'Clássico das Multidões Baiano',
        lore: 'Desde 1932, Tricolor de Aço e Leão da Barra protagonizam uma das maiores festas populares do Nordeste, com coreografias e charangas nas arquibancadas.',
        coords: [-12.96, -38.48],
      },
    ],
  },
  PR: {
    stateCode: 'PR',
    territoryTitle: 'Planalto Curitibano, Campos Gerais & Norte Pioneiro',
    footballIdentity:
      'Força que vai dos estádios modernos de Curitiba ao cinturão agrícola do Norte e Oeste paranaense, berço de grandes torcidas no interior.',
    corridorLabel: 'Corredor Curitiba–Ponta Grossa–Londrina–Cascavel',
    corridorCoords: [
      [-25.43, -49.27],
      [-25.09, -50.16],
      [-23.31, -51.16],
      [-23.42, -51.94],
      [-24.96, -53.46],
    ],
    subRegions: [
      {
        name: 'Grande Curitiba',
        cities: 'Curitiba',
        character: 'Ligga Arena na Água Verde e Couto Pereira no Alto da Glória.',
      },
      {
        name: 'Campos Gerais & Norte do Paraná',
        cities: 'Ponta Grossa · Londrina · Maringá',
        character: 'Clubes tradicionais com títulos estaduais e passagens marcantes pelas Séries A e B.',
      },
      {
        name: 'Oeste Paranaense',
        cities: 'Cascavel',
        character: 'Ouro e preto no Olímpico Regional em constante ascensão.',
      },
    ],
    rivalries: [
      {
        id: 'pr_atletiba',
        name: 'Atletiba',
        clubAId: 'athleticopr',
        clubBId: 'coritiba',
        city: 'Curitiba',
        epicenterStadium: 'Ligga Arena / Couto Pereira',
        establishedYear: 1924,
        intensityLabel: 'Clássico dos 100 Anos',
        lore: 'Centenária rivalidade curitibana iniciada em 1924 entre Furacão e Coxa Branca, que já decidiu incontáveis títulos paranaenses e duelos nacionais.',
        coords: [-25.43, -49.27],
      },
      {
        id: 'pr_norte_cafe',
        name: 'Clássico do Café',
        clubAId: 'londrina',
        clubBId: 'maringa',
        city: 'Londrina / Maringá',
        epicenterStadium: 'Estádio do Café / Willie Davids',
        establishedYear: 1962,
        intensityLabel: 'Duelo do Norte',
        lore: 'Representa a disputa regional entre as duas principais cidades do Norte paranaense, herdeiras da tradição cafeeira.',
        coords: [-23.36, -51.55],
      },
    ],
  },
  SC: {
    stateCode: 'SC',
    territoryTitle: 'Ilha de Santa Catarina, Sul Carbonífero & Oeste',
    footballIdentity:
      'Um dos estaduais mais equilibrados do Brasil, espalhado da ponte Hercílio Luz ao Vale do Itajaí, Norte industrial, Carvão e Grande Oeste.',
    corridorLabel: 'Arco Litorâneo & Rota do Oeste Catarinense',
    corridorCoords: [
      [-28.68, -49.37],
      [-27.59, -48.55],
      [-27.1, -48.92],
      [-26.3, -48.85],
      [-27.1, -52.62],
    ],
    subRegions: [
      {
        name: 'Grande Florianópolis',
        cities: 'Florianópolis',
        character: 'Ilha (Ressacada) versus Estreito (Orlando Scarpelli) no maior clássico da capital.',
      },
      {
        name: 'Vale do Itajaí & Norte',
        cities: 'Joinville · Brusque · Balneário Camboriú',
        character: 'Forte presença no futebol catarinense com arenas compactas e torcidas fiéis.',
      },
      {
        name: 'Sul & Grande Oeste',
        cities: 'Criciúma · Chapecó',
        character: 'Estádio Majestoso do Sul carbonífero e a Arena Condá no Oeste.',
      },
    ],
    rivalries: [
      {
        id: 'sc_florianopolis',
        name: 'Clássico de Florianópolis',
        clubAId: 'avai',
        clubBId: 'figueirense',
        city: 'Florianópolis',
        epicenterStadium: 'Ressacada / Orlando Scarpelli',
        establishedYear: 1924,
        intensityLabel: 'Ilha vs Continente',
        lore: 'Separa a Ilha de Santa Catarina do Continente através da Ponte Hercílio Luz desde 1924, sendo o clássico de maior história da capital.',
        coords: [-27.6, -48.56],
      },
      {
        id: 'sc_tigre_verdao',
        name: 'Sul vs Oeste (Criciúma x Chape)',
        clubAId: 'criciuma',
        clubBId: 'chapecoense',
        city: 'Criciúma / Chapecó',
        epicenterStadium: 'Heriberto Hülse / Arena Condá',
        establishedYear: 1974,
        intensityLabel: 'Forças do Interior',
        lore: 'Encontro entre dois grandes representantes do interior catarinense na elite nacional e finais do estadual.',
        coords: [-27.9, -51.0],
      },
    ],
  },
  PE: {
    stateCode: 'PE',
    territoryTitle: 'Capibaribe, Agreste & Sertão Pernambucano',
    footballIdentity:
      'Três torcidas apaixonadas na capital formando o Trio de Ferro do Recife, somadas à tradição do Agreste em Caruaru e ao Sertão do São Francisco.',
    corridorLabel: 'Rota Recife–Caruaru–Petrolina',
    corridorCoords: [
      [-8.05, -34.88],
      [-8.28, -35.97],
      [-9.39, -40.5],
    ],
    subRegions: [
      {
        name: 'Região Metropolitana do Recife',
        cities: 'Recife · Camaragibe',
        character: 'Ilha do Retiro, Aflitos, Arruda e Arena de Pernambuco em raio curto.',
      },
      {
        name: 'Agreste & Sertão',
        cities: 'Caruaru · Petrolina',
        character: 'Patativa do Agreste no Lacerdão e força sertaneja às margens do Velho Chico.',
      },
    ],
    rivalries: [
      {
        id: 'pe_multidoes',
        name: 'Clássico das Multidões',
        clubAId: 'sport',
        clubBId: 'santacruz',
        city: 'Recife',
        epicenterStadium: 'Ilha do Retiro / Arruda',
        establishedYear: 1916,
        intensityLabel: 'Trio de Ferro',
        lore: 'Rivalidade de massas entre Leão da Ilha e Cobra Coral que lota arquibancadas há mais de um século no Recife.',
        coords: [-8.04, -34.89],
      },
      {
        id: 'pe_classicos',
        name: 'Clássico dos Clássicos',
        clubAId: 'nautico',
        clubBId: 'sport',
        city: 'Recife',
        epicenterStadium: 'Aflitos / Ilha do Retiro',
        establishedYear: 1909,
        intensityLabel: '3º Mais Antigo do Brasil',
        lore: 'Disputado desde 1909 entre alvirrubros e rubro-negros, é um dos três confrontos mais antigos de todo o futebol brasileiro.',
        coords: [-8.06, -34.9],
      },
    ],
  },
  CE: {
    stateCode: 'CE',
    territoryTitle: 'Terra da Luz & Centro-Sul Cearense',
    footballIdentity:
      'Palco de um dos clássicos mais vibrantes do país na Arena Castelão, com forte base popular nos bairros de Fortaleza e no interior do Cariri/Centro-Sul.',
    corridorLabel: 'Eixo Fortaleza–Iguatu',
    corridorCoords: [
      [-3.73, -38.52],
      [-6.36, -39.3],
    ],
    subRegions: [
      {
        name: 'Grande Fortaleza',
        cities: 'Fortaleza',
        character: 'Arena Castelão e Presidente Vargas divididos entre Pici, Porangabuçu e Barra do Ceará.',
      },
      {
        name: 'Centro-Sul Cearense',
        cities: 'Iguatu',
        character: 'Azulão do Centro-Sul fortalecendo o futebol interiorano.',
      },
    ],
    rivalries: [
      {
        id: 'ce_classico_rei',
        name: 'Clássico-Rei Cearense',
        clubAId: 'fortaleza',
        clubBId: 'ceara',
        city: 'Fortaleza',
        epicenterStadium: 'Arena Castelão',
        establishedYear: 1918,
        intensityLabel: 'Mosaicos do Brasil',
        lore: 'Famoso pelos mosaicos gigantes no Castelão, une Leão do Pici e Vozão em batalhas memoráveis pelo estadual, Nordestão e Série A.',
        coords: [-3.75, -38.52],
      },
      {
        id: 'ce_cla_paz',
        name: 'Clássico da Paz',
        clubAId: 'ceara',
        clubBId: 'ferroviario',
        city: 'Fortaleza',
        epicenterStadium: 'Presidente Vargas / Castelão',
        establishedYear: 1938,
        intensityLabel: 'Tradição da Capital',
        lore: 'Encontro entre o Alvinegro e o Ferrão da Barra do Ceará, símbolo dos bairros operários e ferroviários de Fortaleza.',
        coords: [-3.72, -38.54],
      },
    ],
  },
  GO: {
    stateCode: 'GO',
    territoryTitle: 'Planalto Central & Estrada de Ferro Goiana',
    footballIdentity:
      'Goiânia concentra um trio de rivalidades intensas no Centro-Oeste, apoiado pelas forças de Aparecida, Anápolis e Sudeste goiano.',
    corridorLabel: 'Eixo Anápolis–Goiânia–Catalão',
    corridorCoords: [
      [-16.33, -48.95],
      [-16.68, -49.26],
      [-16.82, -49.24],
      [-18.17, -47.95],
    ],
    subRegions: [
      {
        name: 'Grande Goiânia',
        cities: 'Goiânia · Aparecida de Goiânia',
        character: 'Serrinha, Antônio Accioly e OBA concentram a maior efervescência do Centro-Oeste.',
      },
      {
        name: 'Anápolis & Sudeste Goiano',
        cities: 'Anápolis · Catalão · Goiatuba',
        character: 'Estádios vibrantes do interior com tradição de acesso nacional.',
      },
    ],
    rivalries: [
      {
        id: 'go_goias_vila',
        name: 'O Maior Clássico de Goiás',
        clubAId: 'goias',
        clubBId: 'vilanovago',
        city: 'Goiânia',
        epicenterStadium: 'Serrinha / OBA / Serra Dourada',
        establishedYear: 1943,
        intensityLabel: 'Dérbi Goiano',
        lore: 'Esmeraldino versus Tigre divide Goiânia desde 1943 em jogos carregados de rivalidade entre Setor Bela Vista e Setor Leste Vila Nova.',
        coords: [-16.67, -49.25],
      },
      {
        id: 'go_dragao_esmeraldino',
        name: 'Clássico do Equilíbrio',
        clubAId: 'atleticogo',
        clubBId: 'goias',
        city: 'Goiânia',
        epicenterStadium: 'Antônio Accioly / Serrinha',
        establishedYear: 1943,
        intensityLabel: 'Duelo de Série A',
        lore: 'Confronto entre o decano Dragão de Campinas e o maior campeão goiano, recorrente nas principais divisões do país.',
        coords: [-16.69, -49.28],
      },
    ],
  },
  PA: {
    stateCode: 'PA',
    territoryTitle: 'Baía do Guajará & Sudeste Paraense',
    footballIdentity:
      'Berço do clássico mais disputado do mundo em número de edições: o Re-Pa em Belém, além da força de Marabá no interior amazônico.',
    corridorLabel: 'Eixo Belém–Marabá',
    corridorCoords: [
      [-1.46, -48.5],
      [-5.37, -49.12],
    ],
    subRegions: [
      {
        name: 'Grande Belém',
        cities: 'Belém',
        character: 'Avenida Almirante Barroso abriga Curuzu e Baenão a poucos metros de distância.',
      },
      {
        name: 'Carajás & Sudeste Paraense',
        cities: 'Marabá',
        character: 'Casa do Águia de Marabá no Zinho de Oliveira.',
      },
    ],
    rivalries: [
      {
        id: 'pa_repa',
        name: 'Re-Pa (Clássico Rei da Amazônia)',
        clubAId: 'remo',
        clubBId: 'paysandu',
        city: 'Belém',
        epicenterStadium: 'Mangueirão / Baenão / Curuzu',
        establishedYear: 1914,
        intensityLabel: 'Patrimônio Cultural',
        lore: 'Mais de 770 jogos desde 1914. Patrimônio cultural imaterial do Pará, é o clássico mais jogado do planeta entre dois estádios vizinhos na Almirante Barroso.',
        coords: [-1.45, -48.48],
      },
    ],
  },
  AL: {
    stateCode: 'AL',
    territoryTitle: 'Lagoas de Maceió & Agreste Alagoano',
    footballIdentity:
      'Maceió vibra no Estádio Rei Pelé com o Clássico das Multidões entre CRB e CSA, enquanto Arapiraca representa com orgulho o interior alagoano.',
    corridorLabel: 'Rota Maceió–Murici–Arapiraca',
    corridorCoords: [
      [-9.65, -35.71],
      [-9.31, -35.94],
      [-9.75, -36.66],
    ],
    subRegions: [
      {
        name: 'Litoral & Maceió',
        cities: 'Maceió',
        character: 'Trapichão (Rei Pelé) recebe o duelo histórico entre Galo da Praia e Azulão do Mutange.',
      },
      {
        name: 'Agreste Alagoano',
        cities: 'Arapiraca · Murici',
        character: 'Estádio Coaracy da Mata Fonseca (Fumeirão) com forte pressão local.',
      },
    ],
    rivalries: [
      {
        id: 'al_crb_csa',
        name: 'Clássico das Multidões AL',
        clubAId: 'crb',
        clubBId: 'csa',
        city: 'Maceió',
        epicenterStadium: 'Estádio Rei Pelé',
        establishedYear: 1916,
        intensityLabel: 'Trapichão Lotado',
        lore: 'Disputado desde 1916, divide Maceió entre Pajuçara e Mutange com festas coloridas nas arquibancadas do Rei Pelé.',
        coords: [-9.65, -35.71],
      },
    ],
  },
  RN: {
    stateCode: 'RN',
    territoryTitle: 'Dunas Potiguares & Oeste do Rio Grande do Norte',
    footballIdentity:
      'Natal sustenta o Clássico-Rei Potiguar entre o maior campeão estadual do mundo (ABC) e o Mecão, enquanto Mossoró lidera o futebol do Oeste.',
    corridorLabel: 'Eixo Natal–Mossoró',
    corridorCoords: [
      [-5.79, -35.21],
      [-5.19, -37.34],
    ],
    subRegions: [
      {
        name: 'Grande Natal',
        cities: 'Natal',
        character: 'Frasqueirão na Ponta Negra e Arena das Dunas em Lagoa Nova.',
      },
      {
        name: 'Oeste Potiguar',
        cities: 'Mossoró',
        character: 'Tradição do Potiguar de Mossoró no Nogueirão.',
      },
    ],
    rivalries: [
      {
        id: 'rn_classico_rei',
        name: 'Clássico-Rei Potiguar',
        clubAId: 'abc',
        clubBId: 'americarn',
        city: 'Natal',
        epicenterStadium: 'Frasqueirão / Arena das Dunas',
        establishedYear: 1915,
        intensityLabel: 'Centenário Potiguar',
        lore: 'Alvinegro contra Alvirrubro em confronto mais que centenário que define a supremacia de Natal e do futebol potiguar.',
        coords: [-5.79, -35.21],
      },
    ],
  },
  PB: {
    stateCode: 'PB',
    territoryTitle: 'Litoral Paraibano, Borborema & Sertão dos Dinossauros',
    footballIdentity:
      'União rara entre a força da capital João Pessoa, o Clássico dos Maiorais em Campina Grande e a mística sertaneja de Sousa.',
    corridorLabel: 'Rota João Pessoa–Campina Grande–Sousa',
    corridorCoords: [
      [-7.12, -34.86],
      [-7.23, -35.88],
      [-6.76, -38.23],
    ],
    subRegions: [
      {
        name: 'Litoral & Mata Paraibana',
        cities: 'João Pessoa',
        character: 'Almeidão é a casa do Belo (Botafogo-PB) e grandes noites nordestinas.',
      },
      {
        name: 'Planalto da Borborema & Sertão',
        cities: 'Campina Grande · Sousa',
        character: 'Estádio Amigão e o Marizão no Sertão paraibano.',
      },
    ],
    rivalries: [
      {
        id: 'pb_maiorais',
        name: 'Clássico dos Maiorais',
        clubAId: 'treze',
        clubBId: 'campinense',
        city: 'Campina Grande',
        epicenterStadium: 'Estádio Amigão',
        establishedYear: 1955,
        intensityLabel: 'Rivalidade da Borborema',
        lore: 'Galo da Borborema contra Raposa Feroz transforma Campina Grande em dias de jogo, levando multidões ao Amigão.',
        coords: [-7.23, -35.88],
      },
    ],
  },
  MA: {
    stateCode: 'MA',
    territoryTitle: 'Ilha de São Luís & Região Tocantina',
    footballIdentity:
      'Tradição secular na Ilha de Upaon-Açu com Sampaio Corrêa, Moto Club e MAC, além da presença vibrante de Imperatriz no sul do estado.',
    corridorLabel: 'Rota São Luís–Imperatriz',
    corridorCoords: [
      [-2.53, -44.3],
      [-5.53, -47.49],
    ],
    subRegions: [
      {
        name: 'Ilha de São Luís',
        cities: 'São Luís',
        character: 'Castelão-MA e Nhozinho Santos reúnem a trinca histórica da capital.',
      },
      {
        name: 'Região Tocantina',
        cities: 'Imperatriz',
        character: 'Frei Epifânio recebe o Cavalo de Aço diante de torcida apaixonada.',
      },
    ],
    rivalries: [
      {
        id: 'ma_superclassico',
        name: 'Superclássico Maranhense',
        clubAId: 'sampaiocorrea',
        clubBId: 'motoclub',
        city: 'São Luís',
        epicenterStadium: 'Castelão-MA',
        establishedYear: 1938,
        intensityLabel: 'Paixão Ludovicense',
        lore: 'Bolívia Querida versus Papão do Norte divide São Luís desde a década de 1930 com grandes decisões no Castelão.',
        coords: [-2.53, -44.3],
      },
    ],
  },
  SE: {
    stateCode: 'SE',
    territoryTitle: 'Foz do Sergipe & Agreste Central',
    footballIdentity:
      'Estado compacto onde a rivalidade da capital Aracaju encontra a resistência serrana de Itabaiana e o entusiasmo de Lagarto.',
    corridorLabel: 'Eixo Aracaju–Itabaiana–Lagarto',
    corridorCoords: [
      [-10.95, -37.07],
      [-10.69, -37.43],
      [-10.92, -37.65],
    ],
    subRegions: [
      {
        name: 'Grande Aracaju',
        cities: 'Aracaju',
        character: 'Batistão é o palco compartilhado de Confiança e Sergipe.',
      },
      {
        name: 'Agreste & Centro-Sul',
        cities: 'Itabaiana · Lagarto',
        character: 'Tremendão da Serra e Alviverde mobilizam o interior.',
      },
    ],
    rivalries: [
      {
        id: 'se_classico_maior',
        name: 'Clássico Maior (Sergipe x Confiança)',
        clubAId: 'sergipe',
        clubBId: 'confianca',
        city: 'Aracaju',
        epicenterStadium: 'Arena Batistão',
        establishedYear: 1936,
        intensityLabel: 'Derby de Aracaju',
        lore: 'Mais antigo e popular clássico sergipano, opondo Gipão e Dragão do Bairro Industrial na Arena Batistão.',
        coords: [-10.95, -37.07],
      },
    ],
  },
  PI: {
    stateCode: 'PI',
    territoryTitle: 'Meio-Norte: Teresina, Altos & Litoral',
    footballIdentity:
      'Futebol piauiense marcado pelos encontros no gigante Albertão e na tradição litorânea de Parnaíba.',
    corridorLabel: 'Eixo Parnaíba–Altos–Teresina',
    corridorCoords: [
      [-2.91, -41.78],
      [-5.04, -42.46],
      [-5.09, -42.8],
    ],
    subRegions: [
      {
        name: 'Teresina & Região de Altos',
        cities: 'Teresina · Altos',
        character: 'Albertão e Lindolfo Monteiro lideram as competições estaduais e nacionais.',
      },
      {
        name: 'Litoral Piauiense',
        cities: 'Parnaíba',
        character: 'Tubarão do Litoral mantendo acesa a força do delta.',
      },
    ],
    rivalries: [
      {
        id: 'pi_classico_teresina',
        name: 'Dérbi da Capital Piauiense',
        clubAId: 'riverpi',
        clubBId: 'fluminenspi',
        city: 'Teresina',
        epicenterStadium: 'Albertão / Lindolfo Monteiro',
        establishedYear: 1948,
        intensityLabel: 'Batalha do Piauí',
        lore: 'Galo Carijó e Vaqueiro Belchior medem forças em Teresina por hegemonia estadual e vagas nacionais.',
        coords: [-5.09, -42.8],
      },
    ],
  },
  AM: {
    stateCode: 'AM',
    territoryTitle: 'Encontro das Águas & Polo Amazônico',
    footballIdentity:
      'Manaus reúne a imponente Arena da Amazônia e clubes em forte ascensão nacional ao lado do centenário Nacional-AM.',
    corridorLabel: 'Cinturão Urbano de Manaus',
    corridorCoords: [
      [-3.12, -60.02],
      [-3.05, -59.95],
    ],
    subRegions: [
      {
        name: 'Zona Centro-Oeste & Arena',
        cities: 'Manaus',
        character: 'Arena da Amazônia e Estádio da Colina sediam as campanhas das Séries B, C e D.',
      },
    ],
    rivalries: [
      {
        id: 'am_manaus_amazonas',
        name: 'Duelo da Arena da Amazônia',
        clubAId: 'amazonas',
        clubBId: 'manaus',
        city: 'Manaus',
        epicenterStadium: 'Arena da Amazônia',
        establishedYear: 2019,
        intensityLabel: 'Nova Potência do Norte',
        lore: 'Rivalidade moderna que impulsionou o futebol amazonense para os holofotes nacionais nas Séries B e C.',
        coords: [-3.08, -60.02],
      },
    ],
  },
  MT: {
    stateCode: 'MT',
    territoryTitle: 'Pantanal, Cerrado & Médio-Norte Agrícola',
    footballIdentity:
      'Da Arena Pantanal em Cuiabá à força do interior em Lucas do Rio Verde e Rondonópolis, unindo clubes centenários e projetos modernos.',
    corridorLabel: 'Eixo Rondonópolis–Cuiabá–Lucas do Rio Verde',
    corridorCoords: [
      [-16.47, -54.64],
      [-15.6, -56.1],
      [-13.05, -55.91],
    ],
    subRegions: [
      {
        name: 'Baixada Cuiabana',
        cities: 'Cuiabá',
        character: 'Arena Pantanal abriga o Dourado e o tradicional Mixto.',
      },
      {
        name: 'Médio-Norte & Sul',
        cities: 'Lucas do Rio Verde · Rondonópolis',
        character: 'Passo das Emas e Luthero Lopes impulsionam o interior.',
      },
    ],
    rivalries: [
      {
        id: 'mt_cuiaba_mixto',
        name: 'Clássico da Arena Pantanal',
        clubAId: 'cuiaba',
        clubBId: 'mixto',
        city: 'Cuiabá',
        epicenterStadium: 'Arena Pantanal',
        establishedYear: 2003,
        intensityLabel: 'Tradição vs Ascensão',
        lore: 'Coloca o clube mais vencedor do século XXI em Mato Grosso diante do maior campeão histórico estadual.',
        coords: [-15.6, -56.1],
      },
    ],
  },
  MS: {
    stateCode: 'MS',
    territoryTitle: 'Planalto de Campo Grande & Grande Dourados',
    footballIdentity:
      'Futebol sul-mato-grossense com base histórica no Morenão e competitividade espalhada de Aquidauana a Dourados e Costa Rica.',
    corridorLabel: 'Rota Costa Rica–Campo Grande–Dourados',
    corridorCoords: [
      [-18.54, -53.13],
      [-20.47, -54.62],
      [-22.22, -54.81],
    ],
    subRegions: [
      {
        name: 'Campo Grande & Pantanal',
        cities: 'Campo Grande · Aquidauana',
        character: 'Sede do Operário-MS no tradicional Estádio Morenão.',
      },
      {
        name: 'Norte & Sul do Estado',
        cities: 'Costa Rica · Dourados',
        character: 'Protagonismo recente nas finais estaduais.',
      },
    ],
    rivalries: [
      {
        id: 'ms_galo_dourados',
        name: 'Eixo Norte-Sul MS',
        clubAId: 'operarioms',
        clubBId: 'dourados',
        city: 'Campo Grande / Dourados',
        epicenterStadium: 'Morenão / Douradão',
        establishedYear: 2021,
        intensityLabel: 'Decisão Estadual',
        lore: 'Encontro entre a maior camisa tradicional da capital e a principal força do sul do estado.',
        coords: [-21.35, -54.71],
      },
    ],
  },
  DF: {
    stateCode: 'DF',
    territoryTitle: 'Plano Piloto & Regiões Administrativas do DF',
    footballIdentity:
      'O futebol candango nasce nas cidades-satélites de Taguatinga, Gama e Ceilândia, tendo o majestoso Mané Garrincha no centro cívico.',
    corridorLabel: 'Arco Brasília–Taguatinga–Ceilândia–Gama',
    corridorCoords: [
      [-15.79, -47.88],
      [-15.83, -48.06],
      [-15.82, -48.11],
      [-16.02, -48.06],
    ],
    subRegions: [
      {
        name: 'Plano Piloto & Eixo Monumental',
        cities: 'Brasília',
        character: 'Arena BRB Mané Garrincha recebendo grandes públicos do DF.',
      },
      {
        name: 'Satélites Tradicionais',
        cities: 'Gama · Taguatinga · Ceilândia',
        character: 'Bezerrão, Serejão e Abadião sustentam as maiores torcidas locais.',
      },
    ],
    rivalries: [
      {
        id: 'df_verde_amarelo',
        name: 'Clássico Verde-Amarelo',
        clubAId: 'gama',
        clubBId: 'brasiliense',
        city: 'Gama / Taguatinga',
        epicenterStadium: 'Bezerrão / Serejão / Mané Garrincha',
        establishedYear: 2001,
        intensityLabel: 'Maior Duelo Candango',
        lore: 'Periquito do Gama e Jacaré de Taguatinga protagonizam a maior rivalidade do Distrito Federal desde o início dos anos 2000.',
        coords: [-15.92, -48.06],
      },
    ],
  },
  ES: {
    stateCode: 'ES',
    territoryTitle: 'Grande Vitória & Montanhas Capixabas',
    footballIdentity:
      'Cultura capixaba centrada no Kleber Andrade e nos tradicionais clubes ferroviários e alvinegros da capital e interior norte.',
    corridorLabel: 'Eixo Cariacica–Vitória–Águia Branca',
    corridorCoords: [
      [-20.26, -40.42],
      [-20.32, -40.34],
      [-18.98, -40.74],
    ],
    subRegions: [
      {
        name: 'Grande Vitória',
        cities: 'Vitória · Cariacica',
        character: 'Kleber Andrade, Engenheiro Araripe e Salvador Costa.',
      },
      {
        name: 'Noroeste Capixaba',
        cities: 'Águia Branca',
        character: 'Base do Real Noroeste nos torneios nacionais.',
      },
    ],
    rivalries: [
      {
        id: 'es_vi_rio',
        name: 'Clássico dos Gigantes Capixabas',
        clubAId: 'riobrancoes',
        clubBId: 'desportivaes',
        city: 'Vitória / Cariacica',
        epicenterStadium: 'Kleber Andrade / Eng. Araripe',
        establishedYear: 1963,
        intensityLabel: 'Capa-Preta vs Locomotiva',
        lore: 'Maior clássico do Espírito Santo, opondo o maior campeão estadual (Rio Branco) à tradicional Desportiva Ferroviária.',
        coords: [-20.29, -40.38],
      },
    ],
  },
  TO: {
    stateCode: 'TO',
    territoryTitle: 'Vale do Araguaia, Palmas & Bico do Papagaio',
    footballIdentity:
      'Futebol tocantinense distribuído ao longo da BR-153, de Palmas no centro até Araguaína e Tocantinópolis no extremo norte.',
    corridorLabel: 'Corredor Palmas–Araguaína–Tocantinópolis',
    corridorCoords: [
      [-10.18, -48.33],
      [-7.19, -48.21],
      [-6.33, -47.42],
    ],
    subRegions: [
      {
        name: 'Região Central & Norte',
        cities: 'Palmas · Araguaína · Tocantinópolis',
        character: 'Estádio Ribeirão no Bico do Papagaio e Nilton Santos na capital.',
      },
    ],
    rivalries: [
      {
        id: 'to_norte',
        name: 'Dérbi do Bico e Araguaína',
        clubAId: 'tocantinopolis',
        clubBId: 'araguaina',
        city: 'Tocantinópolis / Araguaína',
        epicenterStadium: 'Ribeirão / Mirandão',
        establishedYear: 1993,
        intensityLabel: 'Clássico do Norte TO',
        lore: 'Confronto entre as duas camisas mais fanáticas do norte tocantinense na busca pelo troféu estadual.',
        coords: [-6.76, -47.82],
      },
    ],
  },
  AC: {
    stateCode: 'AC',
    territoryTitle: 'Vale do Acre & Floresta Estadual',
    footballIdentity:
      'Rio Branco e a imponente Arena da Floresta concentram os clubes centenários do futebol acreano e projetos recentes do interior.',
    corridorLabel: 'Eixo Rio Branco–Porto Acre',
    corridorCoords: [
      [-9.97, -67.81],
      [-9.59, -67.53],
    ],
    subRegions: [
      {
        name: 'Baixo Acre',
        cities: 'Rio Branco · Porto Acre',
        character: 'Arena da Floresta recebe as grandes finais do Acreano.',
      },
    ],
    rivalries: [
      {
        id: 'ac_estrelas',
        name: 'Clássico da Floresta',
        clubAId: 'riobrancoac',
        clubBId: 'independenciaac',
        city: 'Rio Branco',
        epicenterStadium: 'Arena da Floresta',
        establishedYear: 1947,
        intensityLabel: 'Decanos Acreanos',
        lore: 'Estrelão contra Tricolor de Aço representa a história viva do futebol acreano desde a década de 1940.',
        coords: [-9.97, -67.81],
      },
    ],
  },
  RO: {
    stateCode: 'RO',
    territoryTitle: 'Madeira-Mamoré & Eixo BR-364',
    footballIdentity:
      'Da capital Porto Velho até Ji-Paraná e Vilhena no Cone Sul, os estádios municipais carregam torcidas aguerridas.',
    corridorLabel: 'Rota Porto Velho–Ji-Paraná–Vilhena',
    corridorCoords: [
      [-8.76, -63.9],
      [-10.88, -61.95],
      [-12.74, -60.15],
    ],
    subRegions: [
      {
        name: 'Madeira & Cone Sul',
        cities: 'Porto Velho · Ji-Paraná · Vilhena',
        character: 'Aluizão, Biancão e Portal da Amazônia formam o triângulo rondoniense.',
      },
    ],
    rivalries: [
      {
        id: 'ro_classico_br364',
        name: 'Clássico da BR-364',
        clubAId: 'portovelho',
        clubBId: 'jiparana',
        city: 'Porto Velho / Ji-Paraná',
        epicenterStadium: 'Aluizão / Biancão',
        establishedYear: 2018,
        intensityLabel: 'Capital vs Coração de RO',
        lore: 'Locomotiva da capital diante do tradicional Galo da BR em decisões vibrantes do Rondoniense.',
        coords: [-9.82, -62.92],
      },
    ],
  },
  RR: {
    stateCode: 'RR',
    territoryTitle: 'Lavrado Roraimense & Boa Vista',
    footballIdentity:
      'No extremo norte do Brasil, o Estádio Canarinho em Boa Vista concentra as decisões e a paixão do futebol roraimense.',
    corridorLabel: 'Eixo Urbano de Boa Vista',
    corridorCoords: [
      [2.82, -60.67],
      [2.85, -60.64],
    ],
    subRegions: [
      {
        name: 'Capital Boa Vista',
        cities: 'Boa Vista',
        character: 'Estádio Canarinho é o templo do Barezão e Roraimense.',
      },
    ],
    rivalries: [
      {
        id: 'rr_canarinho',
        name: 'Duelo do Canarinho',
        clubAId: 'saoraimundorr',
        clubBId: 'gas',
        city: 'Boa Vista',
        epicenterStadium: 'Estádio Canarinho',
        establishedYear: 2015,
        intensityLabel: 'Extremo Norte',
        lore: 'Mundão versus Leão Dourado decide títulos estaduais e vagas para Copa do Brasil e Série D em Boa Vista.',
        coords: [2.82, -60.67],
      },
    ],
  },
  AP: {
    stateCode: 'AP',
    territoryTitle: 'Linha do Equador: Macapá & Santana',
    footballIdentity:
      'Único estado onde o Estádio Zerão tem a linha do meio-campo exatamente sobre a Linha do Equador, unindo Macapá e Santana.',
    corridorLabel: 'Eixo Macapá–Santana (Linha do Equador)',
    corridorCoords: [
      [0.03, -51.07],
      [-0.06, -51.18],
    ],
    subRegions: [
      {
        name: 'Macapá & Santana',
        cities: 'Macapá · Santana',
        character: 'Estádio Zerão permite atacar no Hemisfério Norte e defender no Sul.',
      },
    ],
    rivalries: [
      {
        id: 'ap_equador',
        name: 'Clássico da Linha do Equador',
        clubAId: 'trem',
        clubBId: 'independenteap',
        city: 'Macapá / Santana',
        epicenterStadium: 'Estádio Zerão',
        establishedYear: 1991,
        intensityLabel: 'Hemisférios em Jogo',
        lore: 'Locomotiva de Macapá enfrenta o Carcará de Santana em decisões equilibradas sobre a linha imaginária do Equador.',
        coords: [-0.01, -51.12],
      },
    ],
  },
};

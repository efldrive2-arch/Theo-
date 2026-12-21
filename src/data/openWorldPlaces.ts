export type OpenWorldPlaceCategory = 'favela' | 'brasil' | 'mundo';

export interface OpenWorldPlace {
  id: string;
  name: string;
  city: string;
  regionOrCountry: string;
  stateCode?: string;
  category: OpenWorldPlaceCategory;
  highlightTag: string;
  description: string;
  footballConnection: string;
  suggestedClubId: string;
  accentColor: string;
}

export const OPEN_WORLD_PLACES: OpenWorldPlace[] = [
  // === FAVELAS E COMUNIDADES HISTÓRICAS DO FUTEBOL BRASILEIRO ===
  {
    id: 'rocinha',
    name: 'Rocinha',
    city: 'Rio de Janeiro',
    regionOrCountry: 'RJ · Brasil',
    stateCode: 'RJ',
    category: 'favela',
    highlightTag: 'Comunidade & Futebol de Base',
    description:
      'Maior comunidade do Brasil, encravada entre São Conrado e a Gávea, com forte cultura esportiva, projetos sociais e vista panorâmica do Rio.',
    footballConnection:
      'Campos comunitários e torneios de várzea que revelam talentos para clubes cariocas como Flamengo, Botafogo, Vasco e Fluminense.',
    suggestedClubId: 'flamengo',
    accentColor: '#10b981',
  },
  {
    id: 'complexo_alemao',
    name: 'Complexo do Alemão',
    city: 'Rio de Janeiro',
    regionOrCountry: 'RJ · Brasil',
    stateCode: 'RJ',
    category: 'favela',
    highlightTag: 'Teleférico & Escolinhas',
    description:
      'Conjunto de comunidades da Zona Norte carioca conhecido pela energia cultural, coletivos esportivos e tradição no futebol de rua.',
    footballConnection:
      'Copas comunitárias que movimentam milhares de moradores todo fim de semana com foco em inclusão social pelo esporte.',
    suggestedClubId: 'vasco',
    accentColor: '#38bdf8',
  },
  {
    id: 'vidigal',
    name: 'Vidigal',
    city: 'Rio de Janeiro',
    regionOrCountry: 'RJ · Brasil',
    stateCode: 'RJ',
    category: 'favela',
    highlightTag: 'Morro Dois Irmãos & Várzea',
    description:
      'Comunidade à beira-mar aos pés do Morro Dois Irmãos, célebre pela arte, música e projetos sociais voltados à juventude.',
    footballConnection:
      'A famosa Vila Olímpica e campinhos da comunidade recebem peladas clássicas com vista para o Atlântico.',
    suggestedClubId: 'fluminense',
    accentColor: '#f59e0b',
  },
  {
    id: 'paraisopolis',
    name: 'Paraisópolis',
    city: 'São Paulo',
    regionOrCountry: 'SP · Brasil',
    stateCode: 'SP',
    category: 'favela',
    highlightTag: 'Território do Futebol Paulista',
    description:
      'Uma das maiores comunidades de São Paulo, vizinha ao Morumbi, com intensa vida comercial, cultural e ligas amadoras organizadas.',
    footballConnection:
      'Sede de torneios tradicionais da várzea paulistana e ponto de encontro de torcedores e atletas da base.',
    suggestedClubId: 'saopaulo',
    accentColor: '#ef4444',
  },
  {
    id: 'heliopolis',
    name: 'Heliópolis',
    city: 'São Paulo',
    regionOrCountry: 'SP · Brasil',
    stateCode: 'SP',
    category: 'favela',
    highlightTag: 'Cidade Nova & Esporte Social',
    description:
      'Maior favela da capital paulista, referência em mobilização comunitária, rádios locais e centros de formação esportiva.',
    footballConnection:
      'Campos de terra batida e gramado sintético formam jovens atletas todos os dias para os campeonatos de São Paulo.',
    suggestedClubId: 'corinthians',
    accentColor: '#a855f7',
  },
  {
    id: 'brasilia_teimosa',
    name: 'Brasília Teimosa',
    city: 'Recife',
    regionOrCountry: 'PE · Brasil',
    stateCode: 'PE',
    category: 'favela',
    highlightTag: 'Orla & Futebol de Praia',
    description:
      'Bairro histórico à beira-mar do Recife símbolo de resistência popular, gastronomia nordestina e paixão esportiva.',
    footballConnection:
      'Areia e campos locais revelam pontas habilidosos que abastecem Sport, Santa Cruz e Náutico.',
    suggestedClubId: 'santacruz',
    accentColor: '#f97316',
  },
  {
    id: 'aglomerado_serra',
    name: 'Aglomerado da Serra',
    city: 'Belo Horizonte',
    regionOrCountry: 'MG · Brasil',
    stateCode: 'MG',
    category: 'favela',
    highlightTag: 'Ladeira & Várzea Mineira',
    description:
      'Maior conjunto de vilas de Belo Horizonte, com vista da Serra do Curral e tradição cultural ligada ao hip-hop e futebol amador.',
    footballConnection:
      'Desafios de futebol entre vilas movimentam a cidade com grandes revelações para Cruzeiro, Atlético-MG e América-MG.',
    suggestedClubId: 'atleticomg',
    accentColor: '#eab308',
  },

  // === LUGARES INESQUECÍVEIS DO BRASIL ===
  {
    id: 'maracana',
    name: 'Estádio do Maracanã',
    city: 'Rio de Janeiro',
    regionOrCountry: 'RJ · Brasil',
    stateCode: 'RJ',
    category: 'brasil',
    highlightTag: 'Templo Sagrado do Futebol',
    description:
      'Palco de duas finais de Copa do Mundo, do milésimo gol de Pelé e das maiores decisões do futebol sul-americano.',
    footballConnection:
      'Casa dos clássicos cariocas, da Seleção Brasileira e das noites épicas de Libertadores.',
    suggestedClubId: 'flamengo',
    accentColor: '#10b981',
  },
  {
    id: 'cristo_redentor',
    name: 'Cristo Redentor & Corcovado',
    city: 'Rio de Janeiro',
    regionOrCountry: 'RJ · Brasil',
    stateCode: 'RJ',
    category: 'brasil',
    highlightTag: 'Maravilha do Mundo',
    description:
      'Cartão-postal do Brasil a 709 metros de altitude no Parque Nacional da Tijuca, iluminado com as cores da Seleção em dias de jogo.',
    footballConnection:
      'Ícone que recebe atletas campeões mundiais e celebra as grandes conquistas do futebol nacional.',
    suggestedClubId: 'botafogo',
    accentColor: '#38bdf8',
  },
  {
    id: 'esplanada_brasilia',
    name: 'Esplanada dos Ministérios & Congresso',
    city: 'Brasília',
    regionOrCountry: 'DF · Brasil',
    stateCode: 'DF',
    category: 'brasil',
    highlightTag: 'Capital Política & Centro Cívico',
    description:
      'Conjunto arquitetônico de Oscar Niemeyer em Brasília, sede dos poderes da República e centro das decisões nacionais e eleitorais.',
    footballConnection:
      'Próxima à Arena BRB Mané Garrincha e ligada ao crescimento do futebol candango com Gama e Brasiliense.',
    suggestedClubId: 'gama',
    accentColor: '#fbbf24',
  },
  {
    id: 'avenida_paulista',
    name: 'Avenida Paulista & MASP',
    city: 'São Paulo',
    regionOrCountry: 'SP · Brasil',
    stateCode: 'SP',
    category: 'brasil',
    highlightTag: 'Coração Financeiro e Cultural',
    description:
      'Principal avenida de São Paulo, ponto histórico de celebrações esportivas, museus, cultura urbana e encontros cívicos.',
    footballConnection:
      'Tradicional ponto de festa das torcidas campeãs brasileiras e sede de exposições históricas do futebol.',
    suggestedClubId: 'palmeiras',
    accentColor: '#22c55e',
  },
  {
    id: 'pelourinho',
    name: 'Pelourinho',
    city: 'Salvador',
    regionOrCountry: 'BA · Brasil',
    stateCode: 'BA',
    category: 'brasil',
    highlightTag: 'Patrimônio Cultural & Música',
    description:
      'Centro histórico de Salvador com casarões coloniais, percussão do Olodum e raízes profundas da cultura afro-brasileira.',
    footballConnection:
      'Vibra nos dias de Ba-Vi entre Bahia e Vitória com tambores e bandeiras espalhadas pelas ladeiras.',
    suggestedClubId: 'bahia',
    accentColor: '#3b82f6',
  },
  {
    id: 'cataratas_iguacu',
    name: 'Cataratas do Iguaçu',
    city: 'Foz do Iguaçu',
    regionOrCountry: 'PR · Brasil',
    stateCode: 'PR',
    category: 'brasil',
    highlightTag: 'Patrimônio Natural da Humanidade',
    description:
      'Conjunto monumental de 275 quedas d’água na fronteira entre Brasil e Argentina, cercado pela Mata Atlântica.',
    footballConnection:
      'Símbolo da força sul-americana que une o futebol brasileiro, paraguaio e argentino na tríplice fronteira.',
    suggestedClubId: 'athleticopr',
    accentColor: '#06b6d4',
  },

  // === LUGARES INESQUECÍVEIS DO MUNDO ===
  {
    id: 'torre_eiffel',
    name: 'Torre Eiffel & Paris',
    city: 'Paris',
    regionOrCountry: 'França · Europa',
    category: 'mundo',
    highlightTag: 'Capital Europeia',
    description:
      'Monumento símbolo de Paris às margens do Sena, cercado por praças onde o futebol europeu se encontra.',
    footballConnection:
      'Cidade-sede do Paris Saint-Germain e palco de finais inesquecíveis de Liga dos Campeões e Copa do Mundo.',
    suggestedClubId: 'psg',
    accentColor: '#60a5fa',
  },
  {
    id: 'coliseu_roma',
    name: 'Coliseu de Roma',
    city: 'Roma',
    regionOrCountry: 'Itália · Europa',
    category: 'mundo',
    highlightTag: 'História Milenar',
    description:
      'O anfiteatro romano mais famoso do planeta, testemunha de dois mil anos de história na Itália.',
    footballConnection:
      'Inspiração arquitetônica para grandes arenas modernas na terra da Serie A italiana e da Azzurra.',
    suggestedClubId: 'intermilan',
    accentColor: '#f59e0b',
  },
  {
    id: 'big_ben_wembley',
    name: 'Big Ben & Wembley Way',
    city: 'Londres',
    regionOrCountry: 'Inglaterra · Europa',
    category: 'mundo',
    highlightTag: 'Berço das Regras Modernas',
    description:
      'Marco histórico às margens do Tâmisa no coração de Londres, ligando tradição parlamentar e cultura esportiva.',
    footballConnection:
      'Londres reúne gigantes da Premier League e o lendário Estádio de Wembley, catedral do futebol inglês.',
    suggestedClubId: 'arsenal',
    accentColor: '#ef4444',
  },
  {
    id: 'times_square_2026',
    name: 'Times Square & Nova York',
    city: 'Nova York / NJ',
    regionOrCountry: 'EUA · América do Norte',
    category: 'mundo',
    highlightTag: 'Sede da Final Mundial 2026',
    description:
      'Centro pulsante de Manhattan com painéis luminosos gigantes que exibem eventos esportivos para o mundo inteiro.',
    footballConnection:
      'Região metropolitana que recebe a grande final da Copa do Mundo FIFA 2026 no MetLife Stadium.',
    suggestedClubId: 'intermiami',
    accentColor: '#38bdf8',
  },
  {
    id: 'bernabeu_madri',
    name: 'Puerta del Sol & Madri',
    city: 'Madri',
    regionOrCountry: 'Espanha · Europa',
    category: 'mundo',
    highlightTag: 'Capital da La Liga',
    description:
      'Praça icônica no centro de Madri onde torcedores se reúnem para celebrar conquistas europeias e mundiais.',
    footballConnection:
      'Casa do Real Madrid e do Atlético de Madrid, berço de grandes capítulos do futebol internacional.',
    suggestedClubId: 'realmadrid',
    accentColor: '#eab308',
  },
  {
    id: 'piramides_gize',
    name: 'Pirâmides de Gizé',
    city: 'Cairo / Gizé',
    regionOrCountry: 'Egito · África',
    category: 'mundo',
    highlightTag: 'Patrimônio Mundial',
    description:
      'As históricas pirâmides do Egito às portas do Cairo, conectando história antiga e paixão moderna.',
    footballConnection:
      'O Cairo respira futebol como casa do Al Ahly, maior campeão continental do futebol africano.',
    suggestedClubId: 'alahly',
    accentColor: '#f97316',
  },
];

// === POLÍTICA & MODO ELEIÇÃO (CALENDÁRIO OFICIAL TSE + PLATAFORMAS NEUTRAS) ===

export type ElectionCycleType = 'presidente' | 'prefeito' | 'none';

export interface ElectionYearInfo {
  year: number;
  isElectionYear: boolean;
  electionType: ElectionCycleType;
  title: string;
  scopeLabel: string;
  cycleNote: string;
  nextElectionYear: number;
  nextElectionType: 'presidente' | 'prefeito';
}

/**
 * Calendário Eleitoral Brasileiro (TSE):
 * - Eleições Gerais (Presidente, Governadores, Congresso): 2026, 2030, 2034... (4 em 4 anos)
 * - Eleições Municipais (Prefeito, Vereadores): 2028, 2032, 2036... (4 em 4 anos após 2024)
 * - Anos ímpares (2027, 2029, 2031...): Sem eleição — Modo Eleição fechado.
 */
export function getElectionYearInfo(year: number): ElectionYearInfo {
  const safeYear = Math.max(2024, Math.floor(year));
  if (safeYear >= 2026 && (safeYear - 2026) % 4 === 0) {
    return {
      year: safeYear,
      isElectionYear: true,
      electionType: 'presidente',
      title: `Eleições Gerais ${safeYear} — Presidente da República`,
      scopeLabel: 'Escopo Nacional (Brasil)',
      cycleNote:
        'Segundo o calendário eleitoral oficial do TSE, eleições para Presidente ocorrem de 4 em 4 anos (2026, 2030, 2034...).',
      nextElectionYear: safeYear + 2,
      nextElectionType: 'prefeito',
    };
  }

  if (safeYear >= 2028 && (safeYear - 2028) % 4 === 0) {
    return {
      year: safeYear,
      isElectionYear: true,
      electionType: 'prefeito',
      title: `Eleições Municipais ${safeYear} — Prefeito(a)`,
      scopeLabel: 'Escopo Municipal (Prefeitura)',
      cycleNote:
        'Segundo o calendário eleitoral oficial do TSE, eleições para Prefeito ocorrem de 4 em 4 anos após 2024 (2028, 2032, 2036...).',
      nextElectionYear: safeYear + 2,
      nextElectionType: 'presidente',
    };
  }

  // Find next valid election year (>= 2026)
  let probe = safeYear + 1;
  while (probe < safeYear + 6) {
    if (probe >= 2026 && (probe - 2026) % 4 === 0) {
      return {
        year: safeYear,
        isElectionYear: false,
        electionType: 'none',
        title: `Ano ${safeYear} — Sem Eleição Programada`,
        scopeLabel: 'Período Sem Votação',
        cycleNote:
          'Modo Eleição fica fechado fora de anos eleitorais (Calendário TSE: 2026 Presidente, 2028 Prefeito, 2030 Presidente...).',
        nextElectionYear: probe,
        nextElectionType: 'presidente',
      };
    }
    if (probe >= 2028 && (probe - 2028) % 4 === 0) {
      return {
        year: safeYear,
        isElectionYear: false,
        electionType: 'none',
        title: `Ano ${safeYear} — Sem Eleição Programada`,
        scopeLabel: 'Período Sem Votação',
        cycleNote:
          'Modo Eleição fica fechado fora de anos eleitorais (Calendário TSE: 2026 Presidente, 2028 Prefeito, 2030 Presidente...).',
        nextElectionYear: probe,
        nextElectionType: 'prefeito',
      };
    }
    probe++;
  }

  return {
    year: safeYear,
    isElectionYear: false,
    electionType: 'none',
    title: `Ano ${safeYear} — Sem Eleição Programada`,
    scopeLabel: 'Período Sem Votação',
    cycleNote: 'Modo Eleição disponível apenas em anos eleitorais oficiais.',
    nextElectionYear: 2026,
    nextElectionType: 'presidente',
  };
}

export interface CivicElectionCandidate {
  id: string;
  name: string;
  ballotNumber: number;
  coalitionTag: string;
  focusArea: string;
  proposals: string[];
  accentColor: string;
}

export interface ElectionResultRecord {
  year: number;
  electionType: 'presidente' | 'prefeito';
  winnerId: string;
  winnerName: string;
  coalitionTag: string;
  votedForId: string;
  tallies: { candidateId: string; name: string; votesPct: number }[];
  recordedAt: string;
}

/**
 * Candidatos cívicos fictícios com plataformas equilibradas voltadas a cidades, educação e futebol.
 * Sem notas, rankings ou juízos de valor — quem receber mais votos na urna vence.
 */
export function getCandidatesForElection(
  electionType: 'presidente' | 'prefeito',
  stateCode = 'BR'
): CivicElectionCandidate[] {
  if (electionType === 'presidente') {
    return [
      {
        id: 'pres-esporte-base',
        name: 'Helena Vasconcelos',
        ballotNumber: 12,
        coalitionTag: 'Frente Esporte & Educação (FEE)',
        focusArea: 'Escolinhas Comunitárias & Ligas de Base',
        proposals: [
          'Programa nacional de campos iluminados e gramados comunitários nas periferias.',
          'Bolsa-Atleta escolar integrada ao calendário estudantil em todos os 27 estados.',
          'Fomento ao futebol feminino e às divisões regionais de acesso.',
        ],
        accentColor: '#10b981',
      },
      {
        id: 'pres-infraestrutura',
        name: 'Ricardo Nogueira',
        ballotNumber: 24,
        coalitionTag: 'Aliança Infraestrutura Nacional (AIN)',
        focusArea: 'Mobilidade, Transporte & Arenas',
        proposals: [
          'Integração ferroviária e metroviária até grandes estádios e centros esportivos.',
          'Modernização energética de centros de treinamento e arenas públicas.',
          'Parcerias regionais para sediar grandes torneios continentais no país.',
        ],
        accentColor: '#38bdf8',
      },
      {
        id: 'pres-cultura-social',
        name: 'Sônia Alencar',
        ballotNumber: 35,
        coalitionTag: 'Movimento Cultura & Comunidade (MCC)',
        focusArea: 'Cultura Popular, Saúde & Cidadania',
        proposals: [
          'Centros poliesportivos com atendimento médico preventivo em comunidades e favelas.',
          'Preservação de museus do futebol e praças históricas em todo o território.',
          'Ampliação de áreas de lazer abertas aos fins de semana.',
        ],
        accentColor: '#f59e0b',
      },
      {
        id: 'pres-desenvolvimento',
        name: 'Marcos Tavares',
        ballotNumber: 48,
        coalitionTag: 'Rede Desenvolvimento & Gestão (RDG)',
        focusArea: 'Economia Regional & Transparência',
        proposals: [
          'Incentivos fiscais para patrocinadores locais apoiarem clubes das Séries C, D e Sem Divisão.',
          'Plataforma digital aberta de acompanhamento de obras esportivas municipais.',
          'Capacitação profissional de gestores esportivos e árbitros regionais.',
        ],
        accentColor: '#a855f7',
      },
    ];
  }

  return [
    {
      id: 'pref-varzea-viva',
      name: `Camila Prado (${stateCode})`,
      ballotNumber: 15,
      coalitionTag: 'Cidade & Várzea Viva',
      focusArea: 'Campos de Bairro & Iluminação',
      proposals: [
        `Reforma e iluminação LED de 40 campos de várzea em bairros e comunidades de ${stateCode}.`,
        'Torneio municipal integrado entre escolinhas de favelas e clubes locais.',
        'Praças esportivas abertas até 22h com monitoria de educação física.',
      ],
      accentColor: '#10b981',
    },
    {
      id: 'pref-mobilidade',
      name: `Eduardo Azevedo (${stateCode})`,
      ballotNumber: 28,
      coalitionTag: 'Compromisso Urbano',
      focusArea: 'Transporte & Acesso aos Estádios',
      proposals: [
        'Linhas expressas de ônibus e ciclovias em dias de jogos e eventos culturais.',
        'Drenagem urbana no entorno dos parques esportivos e avenidas principais.',
        'Revitalização de pontos turísticos e espaços de convivência.',
      ],
      accentColor: '#38bdf8',
    },
    {
      id: 'pref-juventude',
      name: `Patrícia Mendes (${stateCode})`,
      ballotNumber: 33,
      coalitionTag: 'Futuro Jovem Municipal',
      focusArea: 'Educação Integral & Cultura',
      proposals: [
        'Contraturno escolar com futebol, música, leitura e tecnologia nas comunidades.',
        'Apoio a associações esportivas de base e ligas amadoras da cidade.',
        'Eventos culturais gratuitos nas praças públicas aos domingos.',
      ],
      accentColor: '#f59e0b',
    },
  ];
}

export function runCivicElectionTally(
  year: number,
  electionType: 'presidente' | 'prefeito',
  candidates: CivicElectionCandidate[],
  userChoiceId: string
): ElectionResultRecord {
  // Neutral simulated electorate turnout with slight random variation; user's ballot counts strongly as community bloc
  const rawWeights = candidates.map((c) => {
    const base = 20 + Math.random() * 14;
    const userBloc = c.id === userChoiceId ? 11 : 0;
    return { c, weight: base + userBloc };
  });
  const total = rawWeights.reduce((acc, item) => acc + item.weight, 0);
  const tallies = rawWeights
    .map((item) => ({
      candidateId: item.c.id,
      name: item.c.name,
      votesPct: Math.round((item.weight / total) * 1000) / 10,
    }))
    .sort((a, b) => b.votesPct - a.votesPct);

  const winner = candidates.find((c) => c.id === tallies[0]?.candidateId) ?? candidates[0];
  return {
    year,
    electionType,
    winnerId: winner.id,
    winnerName: winner.name,
    coalitionTag: winner.coalitionTag,
    votedForId: userChoiceId,
    tallies,
    recordedAt: new Date().toISOString(),
  };
}

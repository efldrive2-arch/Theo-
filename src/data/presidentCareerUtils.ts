import { CLUBS, CLUBS_BY_ID } from './brazilianFootball';
import {
  BoardAgreementState,
  BoardDirectorProfile,
  BoardMeetingRecord,
  BoardNegotiationStrategy,
  Club,
  PresidentApprovalPoint,
  PresidentCareerState,
  PresidentCoachProfile,
  PresidentDecisionEvent,
  PresidentDecisionOption,
  PresidentGovernanceStyle,
  PresidentInfrastructure,
  PresidentSponsorDeal,
  PresidentTicketPolicy,
} from '../types/football';

export const MONTH_LABELS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const PRESIDENT_GOVERNANCE_OPTIONS: Array<{
  id: PresidentGovernanceStyle;
  label: string;
  desc: string;
  cashBonusM: number;
  debtModM: number;
  fanBonus: number;
  boardBonus: number;
}> = [
  {
    id: 'investidor',
    label: 'Investidor Ousado',
    desc: 'Caixa inicial reforçado para contratar estrelas e buscar títulos já no 1º ano.',
    cashBonusM: 28,
    debtModM: 12,
    fanBonus: 6,
    boardBonus: -2,
  },
  {
    id: 'equilibrado',
    label: 'Gestor Equilibrado',
    desc: 'Foco em superávit, dívida controlada e apoio sólido do conselho.',
    cashBonusM: 10,
    debtModM: -8,
    fanBonus: 2,
    boardBonus: 8,
  },
  {
    id: 'raiz_base',
    label: 'Raiz & Formação da Base',
    desc: 'CT e Base evoluídos, carinho imediato da arquibancada e vendas milionárias de crias.',
    cashBonusM: 4,
    debtModM: -4,
    fanBonus: 10,
    boardBonus: 4,
  },
];

export const PRESIDENT_COACH_POOL: PresidentCoachProfile[] = [
  {
    id: 'pc-dorival',
    name: 'Ricardo Paiva',
    style: 'Equilibrado · Copa',
    rating: 79,
    monthlyWageM: 1.1,
    signingFeeM: 3.5,
    youthBonus: 2,
    attackBonus: 1,
  },
  {
    id: 'pc-ferreira',
    name: 'Thiago Mendes',
    style: 'Pressão Alta · Ofensivo',
    rating: 86,
    monthlyWageM: 2.1,
    signingFeeM: 8.5,
    youthBonus: 3,
    attackBonus: 4,
  },
  {
    id: 'pc-militar',
    name: 'César Oliveira',
    style: 'Compacto · Contra-Ataque',
    rating: 82,
    monthlyWageM: 1.4,
    signingFeeM: 5.0,
    youthBonus: 1,
    attackBonus: 2,
  },
  {
    id: 'pc-base',
    name: 'Marcos Lemos',
    style: 'Formador da Base · Posse',
    rating: 76,
    monthlyWageM: 0.75,
    signingFeeM: 2.0,
    youthBonus: 5,
    attackBonus: 1,
  },
  {
    id: 'pc-estrangeiro',
    name: 'Mateo Herrera',
    style: 'Jogo Posicional · Elite',
    rating: 89,
    monthlyWageM: 2.9,
    signingFeeM: 13.0,
    youthBonus: 2,
    attackBonus: 5,
  },
];

export const PRESIDENT_SPONSOR_OFFERS: PresidentSponsorDeal[] = [
  {
    id: 'sp-nacional',
    brand: 'Banco Horizonte',
    sector: 'Financeiro',
    monthlyIncomeM: 2.2,
    titleBonusM: 12,
    fanDelta: 2,
    minReputation: 35,
  },
  {
    id: 'sp-energia',
    brand: 'Energia Brasil',
    sector: 'Infraestrutura',
    monthlyIncomeM: 3.4,
    titleBonusM: 18,
    fanDelta: 1,
    minReputation: 52,
  },
  {
    id: 'sp-bet',
    brand: 'ArenaPlay Global',
    sector: 'Entretenimento',
    monthlyIncomeM: 5.2,
    titleBonusM: 24,
    fanDelta: -3,
    minReputation: 64,
  },
  {
    id: 'sp-aerea',
    brand: 'Cruzeiro Air',
    sector: 'Aviação Internacional',
    monthlyIncomeM: 7.1,
    titleBonusM: 35,
    fanDelta: 4,
    minReputation: 78,
  },
];

const DECISION_TEMPLATES: PresidentDecisionEvent[] = [
  {
    id: 'ev-venda-joia',
    title: 'Proposta Europeia pelo Camisa 10',
    category: 'mercado',
    prompt:
      'Um gigante europeu ofereceu R$ 28M à vista pelo principal craque do elenco. A diretoria financeira recomenda vender, mas a torcida pode chiar.',
    options: [
      {
        id: 'opt-sell',
        label: 'Vender por R$ 28M',
        description: 'Enche o caixa imediatamente, mas reduz força técnica e gera crítica da torcida.',
        cashDeltaM: 28,
        debtDeltaM: 0,
        fanDelta: -9,
        boardDelta: 8,
        squadOvrDelta: -2,
        reputationDelta: 1,
        resultNote: 'Venda milionária fechada! Caixa reforçado, mas a organizada cobrou reposição.',
      },
      {
        id: 'opt-keep-raise',
        label: 'Recusar e Renovar com Aumento',
        description: 'Segura o ídolo e levanta a moral da arquibancada por R$ 6M em luvas.',
        cashDeltaM: -6,
        debtDeltaM: 0,
        fanDelta: 11,
        boardDelta: -2,
        squadOvrDelta: 1,
        reputationDelta: 3,
        resultNote: 'O camisa 10 ficou! A torcida fez festa nas redes e o elenco subiu de nível.',
      },
      {
        id: 'opt-counter',
        label: 'Pedir Empréstimo com Retorno em 6 Meses',
        description: 'Equilibra caixa (+R$ 12M) e mantém a janela competitiva aberta.',
        cashDeltaM: 12,
        debtDeltaM: 0,
        fanDelta: 1,
        boardDelta: 4,
        squadOvrDelta: 0,
        reputationDelta: 1,
        resultNote: 'Acordo inteligente! Parte do dinheiro entrou e a imagem do clube cresceu.',
      },
    ],
  },
  {
    id: 'ev-naming-rights',
    title: 'Negociação de Naming Rights do Estádio',
    category: 'marketing',
    prompt:
      'Uma multinacional propôs batizar a arena por 5 temporadas com aporte imediato de R$ 22M, mas parte da torcida raiz teme perder o nome histórico.',
    options: [
      {
        id: 'opt-accept-nr',
        label: 'Assinar Acordo de Naming Rights',
        description: '+R$ 22M no caixa para investir no time e abater dívida.',
        cashDeltaM: 22,
        debtDeltaM: -6,
        fanDelta: -4,
        boardDelta: 10,
        squadOvrDelta: 0,
        reputationDelta: 4,
        resultNote: 'Arena comercializada! Finanças dispararam e o conselho aplaudiu.',
      },
      {
        id: 'opt-hybrid-nr',
        label: 'Preservar Nome Tradicional + Parceiro',
        description: 'Acordo menor (+R$ 11M), porém com respeito à história do clube.',
        cashDeltaM: 11,
        debtDeltaM: 0,
        fanDelta: 5,
        boardDelta: 5,
        squadOvrDelta: 0,
        reputationDelta: 2,
        resultNote: 'Fórmula mista aprovada por unanimidade entre conselho e torcida.',
      },
      {
        id: 'opt-reject-nr',
        label: 'Recusar e Honrar a Tradição',
        description: 'Sem dinheiro extra, mas gera enorme empatia popular.',
        cashDeltaM: 0,
        debtDeltaM: 0,
        fanDelta: 10,
        boardDelta: -4,
        squadOvrDelta: 0,
        reputationDelta: 1,
        resultNote: 'Decisão romântica ovacionada pela arquibancada.',
      },
    ],
  },
  {
    id: 'ev-protesto-organizada',
    title: 'Reunião Quente com a Torcida Organizada',
    category: 'torcida',
    prompt:
      'Representantes da torcida pedem ingressos mais baratos e a chegada de um atacante de peso para empurrar o clube no campeonato.',
    options: [
      {
        id: 'opt-promise-star',
        label: 'Contratar Reforço de Impacto (-R$ 14M)',
        description: 'Traz reforço imediato (+2 OVR) e inflama o estádio.',
        cashDeltaM: -14,
        debtDeltaM: 0,
        fanDelta: 12,
        boardDelta: 1,
        squadOvrDelta: 2,
        reputationDelta: 3,
        resultNote: 'Anúncio parou a cidade! Arquibancada lotada e time mais forte.',
      },
      {
        id: 'opt-open-gate',
        label: 'Promover Lote Popular de Ingressos',
        description: 'Pequena queda de receita (-R$ 3M), mas grande paz social.',
        cashDeltaM: -3,
        debtDeltaM: 0,
        fanDelta: 9,
        boardDelta: 2,
        squadOvrDelta: 0,
        reputationDelta: 1,
        resultNote: 'Ação popular trouxe famílias de volta ao estádio.',
      },
      {
        id: 'opt-firm-board',
        label: 'Manter Austera a Gestão Financeira',
        description: 'Preserva o caixa, mas irrita a ala mais impaciente da torcida.',
        cashDeltaM: 2,
        debtDeltaM: -4,
        fanDelta: -6,
        boardDelta: 7,
        squadOvrDelta: 0,
        reputationDelta: 0,
        resultNote: 'Conselho apoiou sua firmeza contra pressões externas.',
      },
    ],
  },
  {
    id: 'ev-amistoso-intl',
    title: 'Convite para Torneio Amistoso no Exterior',
    category: 'financas',
    prompt:
      'Promotores internacionais ofereceram cota de R$ 15M para dois jogos amistosos, elevando a marca do clube lá fora.',
    options: [
      {
        id: 'opt-go-tour',
        label: 'Aceitar Excursão Internacional',
        description: '+R$ 15M e +5 de prestígio global, com pequeno desgaste no grupo.',
        cashDeltaM: 15,
        debtDeltaM: 0,
        fanDelta: 3,
        boardDelta: 7,
        squadOvrDelta: -1,
        reputationDelta: 5,
        resultNote: 'Turnê rendeu exposição global e dinheiro novo no caixa!',
      },
      {
        id: 'opt-stay-train',
        label: 'Priorizar Pré-Temporada no CT',
        description: 'Elenco ganha ritmo físico e entrosamento (+1 OVR).',
        cashDeltaM: -2,
        debtDeltaM: 0,
        fanDelta: 2,
        boardDelta: 2,
        squadOvrDelta: 1,
        reputationDelta: 0,
        resultNote: 'Comissão técnica elogiou o foco 100% competitivo no CT.',
      },
      {
        id: 'opt-send-youth',
        label: 'Enviar Time Alternativo da Base',
        description: 'Ganha parte da cota (+R$ 7M) e revela jovens talentos.',
        cashDeltaM: 7,
        debtDeltaM: 0,
        fanDelta: 4,
        boardDelta: 5,
        squadOvrDelta: 0,
        reputationDelta: 2,
        resultNote: 'Garotos aproveitaram a vitrine e valorizaram a base!',
      },
    ],
  },
  {
    id: 'ev-premiacao-bicho',
    title: 'Pedido de Bicho Dobrado pelo Elenco',
    category: 'vestuario',
    prompt:
      'Capitão e liderança do vestiário pedem premiação extra para a sequência decisiva do campeonato.',
    options: [
      {
        id: 'opt-pay-bonus',
        label: 'Aprovar Premiação Dobrada (-R$ 5M)',
        description: 'Elenco joga no limite (+1 OVR temporário e +torcida).',
        cashDeltaM: -5,
        debtDeltaM: 0,
        fanDelta: 4,
        boardDelta: -1,
        squadOvrDelta: 1,
        reputationDelta: 1,
        resultNote: 'Vestiário fechado! Jogadores entraram mordendo em campo.',
      },
      {
        id: 'opt-meta-bonus',
        label: 'Atrelar Bicho à Meta de Pontos',
        description: 'Gasta só R$ 2M e mantém responsabilidade no orçamento.',
        cashDeltaM: -2,
        debtDeltaM: 0,
        fanDelta: 2,
        boardDelta: 6,
        squadOvrDelta: 0,
        reputationDelta: 1,
        resultNote: 'Meritocracia aprovada por conselho e comissão técnica.',
      },
      {
        id: 'opt-deny-bonus',
        label: 'Recusar e Cobrar Comprometimento',
        description: 'Economia total, mas clima pesa no vestiário.',
        cashDeltaM: 0,
        debtDeltaM: 0,
        fanDelta: -3,
        boardDelta: 4,
        squadOvrDelta: -1,
        reputationDelta: 0,
        resultNote: 'Alguns líderes ficaram insatisfeitos com a recusa.',
      },
    ],
  },
];

export function createInitialPresidentCareer(params: {
  presidentName: string;
  club: Club;
  governanceStyle: PresidentGovernanceStyle;
}): PresidentCareerState {
  const { presidentName, club, governanceStyle } = params;
  const gov =
    PRESIDENT_GOVERNANCE_OPTIONS.find((g) => g.id === governanceStyle) ??
    PRESIDENT_GOVERNANCE_OPTIONS[1];
  const ovr = club.rating.ovr;
  const baseCash = Math.max(12, Math.round((ovr - 58) * 1.9 + gov.cashBonusM));
  const baseDebt = Math.max(0, Math.round((ovr - 55) * 1.6 + gov.debtModM));
  const baseMembers = Math.max(8000, Math.round(club.capacity * (0.45 + (ovr - 65) * 0.015)));
  const startingCoach =
    PRESIDENT_COACH_POOL[ovr >= 78 ? 0 : 3] ?? PRESIDENT_COACH_POOL[0];
  const startingSponsor =
    PRESIDENT_SPONSOR_OFFERS[ovr >= 80 ? 1 : 0] ?? PRESIDENT_SPONSOR_OFFERS[0];

  const infra: PresidentInfrastructure = {
    stadium: Math.min(5, Math.max(1, Math.round((ovr - 60) / 7) + 1)),
    trainingCenter: Math.min(5, Math.max(1, Math.round((ovr - 61) / 8) + (governanceStyle === 'raiz_base' ? 2 : 1))),
    academy: Math.min(5, Math.max(1, Math.round((ovr - 62) / 8) + (governanceStyle === 'raiz_base' ? 2 : 1))),
    marketing: Math.min(5, Math.max(1, Math.round((ovr - 62) / 8) + (governanceStyle === 'investidor' ? 2 : 1))),
  };

  return {
    presidentName: presidentName.trim() || 'Presidente',
    clubId: club.id,
    governanceStyle,
    seasonYear: 2026,
    monthIndex: 0,
    clubCashM: baseCash,
    debtM: baseDebt,
    fanApproval: Math.max(40, Math.min(92, 66 + gov.fanBonus)),
    boardApproval: Math.max(45, Math.min(92, 70 + gov.boardBonus)),
    squadOvr: ovr,
    reputation: Math.max(42, Math.min(95, ovr - 4)),
    ticketPolicy: 'equilibrado',
    coach: startingCoach,
    sponsor: startingSponsor,
    infra,
    membersCount: baseMembers,
    seasonPoints: 0,
    seasonWins: 0,
    seasonDraws: 0,
    seasonLosses: 0,
    seasonProfitM: 0,
    trophiesCount: 0,
    pendingEvent: null,
    history: [],
    logs: [
      {
        id: `init-${Date.now()}`,
        monthLabel: 'Jan/2026',
        text: `${presidentName.trim() || 'Presidente'} assumiu a presidência do ${club.name} com perfil ${gov.label}.`,
        tone: 'positive',
      },
    ],
    transferBudgetM: Math.max(8, Math.round(baseCash * 0.45)),
    boardDirectors: createDefaultBoardDirectors(),
    activeAgreement: null,
    boardMeetings: [],
    approvalHistory: [
      {
        key: '2026-0',
        seasonYear: 2026,
        monthIndex: 0,
        monthLabel: 'Jan/26',
        presidentPopularity: computePopularityValue(
          Math.max(40, Math.min(92, 66 + gov.fanBonus)),
          Math.max(45, Math.min(92, 70 + gov.boardBonus)),
          Math.max(42, Math.min(95, ovr - 4))
        ),
        fanApproval: Math.max(40, Math.min(92, 66 + gov.fanBonus)),
        boardApproval: Math.max(45, Math.min(92, 70 + gov.boardBonus)),
        reputation: Math.max(42, Math.min(95, ovr - 4)),
        note: `Posse presidencial (${gov.label})`,
      },
    ],
  };
}

export function getInfraUpgradeCost(currentLevel: number): number {
  return currentLevel * 9 + 6;
}

export function computeMonthlyFinance(state: PresidentCareerState, club: Club) {
  const ticketMult =
    state.ticketPolicy === 'popular' ? 0.78 : state.ticketPolicy === 'premium' ? 1.28 : 1.0;
  const attendanceFill =
    (state.ticketPolicy === 'popular' ? 0.9 : state.ticketPolicy === 'premium' ? 0.62 : 0.76) *
    (0.65 + (state.fanApproval / 100) * 0.45);
  const stadiumBoost = 1 + (state.infra.stadium - 1) * 0.16;
  const ticketsM =
    Math.round(
      (club.capacity * Math.min(1, attendanceFill) * 0.000048 * ticketMult * stadiumBoost * 2) * 10
    ) / 10;
  const mktBoost = 1 + (state.infra.marketing - 1) * 0.18;
  const membersM = Math.round(state.membersCount * 0.000065 * mktBoost * 10) / 10;
  const sponsorM = Math.round(state.sponsor.monthlyIncomeM * (0.9 + state.infra.marketing * 0.08) * 10) / 10;
  const payrollM =
    Math.round((state.coach.monthlyWageM + Math.max(0.8, (state.squadOvr - 58) * 0.19)) * 10) / 10;
  const debtInterestM = Math.round(state.debtM * 0.025 * 10) / 10;
  const netM = Math.round((ticketsM + membersM + sponsorM - payrollM - debtInterestM) * 10) / 10;
  return { ticketsM, membersM, sponsorM, payrollM, debtInterestM, netM };
}

export function advancePresidentMonth(state: PresidentCareerState): PresidentCareerState {
  const club = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const fin = computeMonthlyFinance(state, club);
  const nextCash = Math.round((state.clubCashM + fin.netM) * 10) / 10;
  const nextDebt =
    nextCash < 0
      ? Math.round((state.debtM + Math.abs(nextCash)) * 10) / 10
      : state.debtM;
  const clampedCash = nextCash < 0 ? 0 : nextCash;

  // Simulate 3 real matches in the month using squad strength + coach + CT + fan approval
  const effectiveOvr =
    state.squadOvr +
    state.coach.attackBonus * 0.45 +
    (state.infra.trainingCenter - 1) * 0.55 +
    (state.fanApproval >= 75 ? 1.2 : state.fanApproval <= 40 ? -1.5 : 0);

  let mWins = 0;
  let mDraws = 0;
  let mLosses = 0;
  for (let i = 0; i < 3; i++) {
    const oppOvr = 66 + Math.random() * 19;
    const roll = (effectiveOvr - oppOvr) * 0.032 + (Math.random() - 0.44);
    if (roll > 0.16) mWins++;
    else if (roll < -0.22) mLosses++;
    else mDraws++;
  }

  const mPts = mWins * 3 + mDraws;
  const ticketFanMod =
    state.ticketPolicy === 'popular' ? 2 : state.ticketPolicy === 'premium' && mLosses >= 2 ? -3 : 0;
  const fanDelta = mWins * 2 - mLosses * 2 + ticketFanMod + (nextCash < 0 ? -2 : 0);
  const boardDelta = (fin.netM >= 0 ? 2 : -3) + mWins - mLosses;
  const membersDelta = Math.round((mWins - mLosses) * 450 + (state.infra.marketing - 1) * 280);

  const monthTag = `${MONTH_LABELS_PT[state.monthIndex]}/${state.seasonYear}`;
  const resultSummary = `${monthTag}: ${mWins}V ${mDraws}E ${mLosses}D em campo · Saldo ${
    fin.netM >= 0 ? '+' : ''
  }R$ ${fin.netM.toFixed(1)}M.`;

  const newLogs = [
    {
      id: `log-${Date.now()}-${state.monthIndex}`,
      monthLabel: monthTag,
      text: resultSummary,
      tone: (mWins >= mLosses && fin.netM >= 0 ? 'positive' : mLosses >= 2 || fin.netM < -2 ? 'negative' : 'neutral') as
        | 'positive'
        | 'negative'
        | 'neutral',
    },
    ...state.logs,
  ].slice(0, 20);

  let nextMonth = state.monthIndex + 1;
  let nextYear = state.seasonYear;
  let seasonPoints = state.seasonPoints + mPts;
  let seasonWins = state.seasonWins + mWins;
  let seasonDraws = state.seasonDraws + mDraws;
  let seasonLosses = state.seasonLosses + mLosses;
  let seasonProfitM = Math.round((state.seasonProfitM + fin.netM) * 10) / 10;
  let trophiesCount = state.trophiesCount;
  let finalCash = clampedCash;
  let finalBoard = Math.max(5, Math.min(100, state.boardApproval + boardDelta));
  let finalFan = Math.max(5, Math.min(100, state.fanApproval + fanDelta));
  let finalRep = state.reputation;
  let history = state.history;

  // End of season summary in December -> January
  if (nextMonth >= 12) {
    const estRank = Math.max(
      1,
      Math.min(20, Math.round(20 - (seasonPoints / 108) * 19 + (Math.random() - 0.5) * 2))
    );
    const wonTitle = estRank === 1 || seasonPoints >= 76;
    // Academy annual transfer revenue bonus
    const youthSaleM = Math.round((state.infra.academy * 3.8 + state.coach.youthBonus * 1.4) * 10) / 10;
    const prizeM = wonTitle ? state.sponsor.titleBonusM + 22 : estRank <= 4 ? 14 : estRank <= 10 ? 7 : 2;
    finalCash = Math.round((finalCash + youthSaleM + prizeM) * 10) / 10;
    if (wonTitle) {
      trophiesCount += 1;
      finalFan = Math.min(100, finalFan + 14);
      finalBoard = Math.min(100, finalBoard + 16);
      finalRep = Math.min(100, finalRep + 8);
    } else if (estRank <= 4) {
      finalFan = Math.min(100, finalFan + 6);
      finalBoard = Math.min(100, finalBoard + 8);
      finalRep = Math.min(100, finalRep + 3);
    } else if (estRank >= 17) {
      finalFan = Math.max(10, finalFan - 12);
      finalBoard = Math.max(10, finalBoard - 14);
    }
    history = [
      {
        year: nextYear,
        leagueRank: estRank,
        points: seasonPoints,
        wins: seasonWins,
        draws: seasonDraws,
        losses: seasonLosses,
        profitM: Math.round((seasonProfitM + youthSaleM + prizeM) * 10) / 10,
        wonTitle,
        coachName: state.coach.name,
      },
      ...history,
    ];
    newLogs.unshift({
      id: `season-end-${nextYear}`,
      monthLabel: `Fim ${nextYear}`,
      text: wonTitle
        ? `CAMPEÃO EM ${nextYear}! Base rendeu R$ ${youthSaleM}M + premiação R$ ${prizeM}M.`
        : `Temporada ${nextYear} encerrada em ${estRank}º (${seasonPoints} pts). Base + prêmio: R$ ${(youthSaleM + prizeM).toFixed(1)}M.`,
      tone: wonTitle || estRank <= 6 ? 'positive' : estRank >= 17 ? 'negative' : 'neutral',
    });
    nextMonth = 0;
    nextYear += 1;
    seasonPoints = 0;
    seasonWins = 0;
    seasonDraws = 0;
    seasonLosses = 0;
    seasonProfitM = 0;
  }

  // Randomly trigger an executive dilemma event (~55% chance per month if none pending)
  const triggerEvent =
    !state.pendingEvent && nextMonth > 0 && Math.random() < 0.58
      ? DECISION_TEMPLATES[Math.floor(Math.random() * DECISION_TEMPLATES.length)]
      : state.pendingEvent;

  // Update active board agreement countdown & director trust
  const curDirectors = ensureBoardDirectors(state);
  const updatedDirectors: BoardDirectorProfile[] = curDirectors.map((d) => {
    const fiscalShift = fin.netM >= 0 ? d.biasFiscal * 2 : -Math.abs(d.biasFiscal) * 2;
    const sportShift = (mWins - mLosses) * (d.biasBudget > 0 ? 1.5 : 0.7);
    const fanShift = (fanDelta >= 0 ? 1 : -1) * Math.max(0.4, d.biasPopularity * 1.5);
    return {
      ...d,
      trust: Math.max(10, Math.min(100, Math.round(d.trust + fiscalShift + sportShift + fanShift))),
    };
  });

  let updatedAgreement: BoardAgreementState | null = state.activeAgreement ?? null;
  if (updatedAgreement && updatedAgreement.status === 'active') {
    const nextLeft = Math.max(0, updatedAgreement.deadlineMonthsLeft - 1);
    if (nextLeft === 0) {
      if (finalFan >= updatedAgreement.popularityTarget) {
        finalCash = Math.round((finalCash + updatedAgreement.bonusCashM) * 10) / 10;
        finalBoard = Math.min(100, finalBoard + 8);
        finalRep = Math.min(100, finalRep + 3);
        updatedAgreement = {
          ...updatedAgreement,
          deadlineMonthsLeft: 0,
          status: 'met',
        };
        newLogs.unshift({
          id: `agree-met-${Date.now()}`,
          monthLabel: monthTag,
          text: `Meta do Conselho cumprida! Torcida em ${finalFan}% (meta ${updatedAgreement.popularityTarget}%). Bônus liberado: +R$ ${updatedAgreement.bonusCashM.toFixed(1)}M!`,
          tone: 'positive' as const,
        });
      } else {
        finalBoard = Math.max(5, finalBoard - updatedAgreement.penaltyBoard);
        updatedAgreement = {
          ...updatedAgreement,
          deadlineMonthsLeft: 0,
          status: 'missed',
        };
        newLogs.unshift({
          id: `agree-miss-${Date.now()}`,
          monthLabel: monthTag,
          text: `Meta de popularidade não atingida (${finalFan}% / ${updatedAgreement.popularityTarget}%). Conselho aplicou perda de ${updatedAgreement.penaltyBoard}% de apoio.`,
          tone: 'negative' as const,
        });
      }
    } else {
      updatedAgreement = {
        ...updatedAgreement,
        deadlineMonthsLeft: nextLeft,
      };
    }
  }

  const nextState: PresidentCareerState = {
    ...state,
    seasonYear: nextYear,
    monthIndex: nextMonth,
    clubCashM: finalCash,
    debtM: nextDebt,
    fanApproval: finalFan,
    boardApproval: finalBoard,
    reputation: finalRep,
    membersCount: Math.max(3000, state.membersCount + membersDelta),
    seasonPoints,
    seasonWins,
    seasonDraws,
    seasonLosses,
    seasonProfitM,
    trophiesCount,
    pendingEvent: triggerEvent,
    history,
    logs: newLogs.slice(0, 20),
    lastMonthFinance: fin,
    impeached: finalBoard <= 10,
    boardDirectors: updatedDirectors,
    activeAgreement: updatedAgreement,
  };
  return upsertCurrentApprovalPoint(
    nextState,
    `${mWins}V ${mDraws}E ${mLosses}D · Saldo ${fin.netM >= 0 ? '+' : ''}R$ ${fin.netM.toFixed(1)}M`
  );
}

export function applyPresidentDecision(
  state: PresidentCareerState,
  option: PresidentDecisionOption
): PresidentCareerState {
  const monthTag = `${MONTH_LABELS_PT[state.monthIndex]}/${state.seasonYear}`;
  const nextState: PresidentCareerState = {
    ...state,
    clubCashM: Math.max(0, Math.round((state.clubCashM + option.cashDeltaM) * 10) / 10),
    debtM: Math.max(0, Math.round((state.debtM + option.debtDeltaM) * 10) / 10),
    fanApproval: Math.max(5, Math.min(100, state.fanApproval + option.fanDelta)),
    boardApproval: Math.max(5, Math.min(100, state.boardApproval + option.boardDelta)),
    squadOvr: Math.max(58, Math.min(92, state.squadOvr + option.squadOvrDelta)),
    reputation: Math.max(30, Math.min(100, state.reputation + option.reputationDelta)),
    pendingEvent: null,
    logs: [
      {
        id: `dec-${Date.now()}`,
        monthLabel: monthTag,
        text: option.resultNote,
        tone: (option.fanDelta + option.boardDelta >= 0 ? 'positive' : 'negative') as
          | 'positive'
          | 'negative',
      },
      ...state.logs,
    ].slice(0, 20),
  };
  return upsertCurrentApprovalPoint(nextState, option.label);
}

export function upgradePresidentInfra(
  state: PresidentCareerState,
  key: keyof PresidentInfrastructure
): PresidentCareerState {
  const cur = state.infra[key];
  if (cur >= 5) return state;
  const cost = getInfraUpgradeCost(cur);
  if (state.clubCashM < cost) return state;
  const labels: Record<keyof PresidentInfrastructure, string> = {
    stadium: 'Estádio & Bilheteria',
    trainingCenter: 'CT Profissional',
    academy: 'Categorias de Base',
    marketing: 'Marketing & Sócio-Torcedor',
  };
  const nextState: PresidentCareerState = {
    ...state,
    clubCashM: Math.round((state.clubCashM - cost) * 10) / 10,
    infra: { ...state.infra, [key]: cur + 1 },
    fanApproval: Math.min(100, state.fanApproval + (key === 'stadium' ? 5 : 2)),
    boardApproval: Math.min(100, state.boardApproval + 4),
    reputation: Math.min(100, state.reputation + 2),
    logs: [
      {
        id: `infra-${Date.now()}`,
        monthLabel: `${MONTH_LABELS_PT[state.monthIndex]}/${state.seasonYear}`,
        text: `Obra entregue: ${labels[key]} evoluiu para o Nível ${cur + 1}! (-R$ ${cost}M)`,
        tone: 'positive' as const,
      },
      ...state.logs,
    ].slice(0, 20),
  };
  return upsertCurrentApprovalPoint(nextState, `Obra entregue: ${labels[key]} Nv.${cur + 1}`);
}

export function pickRandomRivalForPresident(club: Club): Club {
  const sameState = CLUBS.filter(
    (c) => c.id !== club.id && !c.isWorldClub && !c.isNationalTeam && c.state === club.state
  );
  if (sameState.length > 0) return sameState[Math.floor(Math.random() * sameState.length)];
  const national = CLUBS.filter((c) => c.id !== club.id && !c.isWorldClub && !c.isNationalTeam);
  return national[Math.floor(Math.random() * national.length)] ?? CLUBS[1];
}

// ============================================================
// REUNIÕES COM O CONSELHO DELIBERATIVO & DIRETORES
// ============================================================

export const BOARD_STRATEGY_OPTIONS: Array<{
  id: BoardNegotiationStrategy;
  label: string;
  tagline: string;
  budgetTolerance: number;
  fiscalBonus: number;
  popularityBonus: number;
  boardDeltaOnWin: number;
  fanDeltaOnWin: number;
}> = [
  {
    id: 'consenso',
    label: 'Consenso Técnico',
    tagline: 'Apresentação equilibrada com projeção financeira e desportiva.',
    budgetTolerance: 0,
    fiscalBonus: 6,
    popularityBonus: 4,
    boardDeltaOnWin: 3,
    fanDeltaOnWin: 1,
  },
  {
    id: 'ambicioso',
    label: 'Plano Ambicioso',
    tagline: 'Promete títulos e reforços de impacto para liberar verba maior.',
    budgetTolerance: 14,
    fiscalBonus: -10,
    popularityBonus: 8,
    boardDeltaOnWin: 1,
    fanDeltaOnWin: 5,
  },
  {
    id: 'austeridade',
    label: 'Austeridade Fiscal',
    tagline: 'Convence o Conselho e o CFO com rigor no caixa e controle da dívida.',
    budgetTolerance: -10,
    fiscalBonus: 18,
    popularityBonus: -4,
    boardDeltaOnWin: 7,
    fanDeltaOnWin: -2,
  },
  {
    id: 'pressao_popular',
    label: 'Voz das Arquibancadas',
    tagline: 'Apoia-se na força da torcida e dos sócios para pressionar os conselheiros.',
    budgetTolerance: 10,
    fiscalBonus: -6,
    popularityBonus: 14,
    boardDeltaOnWin: -2,
    fanDeltaOnWin: 6,
  },
];

export function createDefaultBoardDirectors(): BoardDirectorProfile[] {
  return [
    {
      id: 'council_president',
      name: 'Dr. Henrique Alencar',
      role: 'Presidente do Conselho Deliberativo',
      archetype: 'Guardião do Estatuto',
      trust: 66,
      biasBudget: -0.45,
      biasPopularity: 0.2,
      biasFiscal: 0.85,
    },
    {
      id: 'cfo',
      name: 'Marcelo Tavares',
      role: 'Diretor Financeiro (CFO)',
      archetype: 'Rigor Fiscal',
      trust: 62,
      biasBudget: -0.7,
      biasPopularity: -0.15,
      biasFiscal: 1.0,
    },
    {
      id: 'football_vp',
      name: 'Rodrigo Mendes',
      role: 'VP de Futebol',
      archetype: 'Competitividade Máxima',
      trust: 70,
      biasBudget: 0.9,
      biasPopularity: 0.35,
      biasFiscal: -0.3,
    },
    {
      id: 'marketing_vp',
      name: 'Camila Duarte',
      role: 'Diretora de Marketing & Sócios',
      archetype: 'Expansão de Marca',
      trust: 68,
      biasBudget: 0.45,
      biasPopularity: 0.8,
      biasFiscal: 0.2,
    },
    {
      id: 'fan_rep',
      name: 'Wagner Nogueira',
      role: 'Representante das Arquibancadas',
      archetype: 'Cobrança da Torcida',
      trust: 64,
      biasBudget: 0.65,
      biasPopularity: 1.0,
      biasFiscal: -0.5,
    },
  ];
}

export function ensureBoardDirectors(state: PresidentCareerState): BoardDirectorProfile[] {
  return state.boardDirectors && state.boardDirectors.length === 5
    ? state.boardDirectors
    : createDefaultBoardDirectors();
}

export interface BoardProposalParams {
  requestedBudgetM: number;
  popularityTarget: number;
  deadlineMonths: number;
  strategy: BoardNegotiationStrategy;
}

export interface DirectorVoteEvaluation {
  director: BoardDirectorProfile;
  supportScore: number; // 0..100
  vote: 'sim' | 'indeciso' | 'nao';
  quote: string;
}

export interface BoardProposalEvaluation {
  votes: DirectorVoteEvaluation[];
  votesFor: number;
  votesUndecided: number;
  votesAgainst: number;
  outcome: 'aprovado' | 'contraproposta' | 'rejeitado';
  counterOfferBudgetM: number;
  counterOfferPopularityTarget: number;
  bonusCashM: number;
  penaltyBoard: number;
  recommendedMaxBudgetM: number;
}

function buildDirectorQuote(
  director: BoardDirectorProfile,
  vote: 'sim' | 'indeciso' | 'nao',
  reqBudgetM: number,
  popTarget: number,
  safeMaxM: number,
  state: PresidentCareerState
): string {
  const highReq = reqBudgetM > safeMaxM * 1.15;
  const boldGoal = popTarget >= state.fanApproval + 10;

  if (director.id === 'cfo') {
    if (vote === 'sim') {
      return `R$ ${reqBudgetM}M cabe no fluxo atual com dívida em R$ ${state.debtM.toFixed(0)}M. Meu voto é favorável.`;
    }
    if (vote === 'indeciso') {
      return `Pedi mais prudência: acima de R$ ${Math.round(safeMaxM)}M o caixa aperta. Com contrapartida clara, posso rever.`;
    }
    return `Inviável aprovar R$ ${reqBudgetM}M agora sem comprometer a folha e os juros mensais.`;
  }

  if (director.id === 'council_president') {
    if (vote === 'sim') {
      return `Proposta responsável e alinhada ao estatuto. Meta de ${popTarget}% com a torcida dá legitimidade ao mandato.`;
    }
    if (vote === 'indeciso') {
      return `O Conselho quer garantias: se reduzir o orçamento ou elevar a meta de popularidade, fechamos acordo.`;
    }
    return `A base deliberativa teme risco patrimonial. Reduza a pedida de R$ ${reqBudgetM}M antes de nova votação.`;
  }

  if (director.id === 'football_vp') {
    if (vote === 'sim') {
      return `Com R$ ${reqBudgetM}M de verba conseguimos reforçar o elenco e brigar no topo! Contem comigo.`;
    }
    if (vote === 'indeciso') {
      return `Dá para trabalhar, mas o ideal seria dar um pouco mais de fôlego para a janela de transferências.`;
    }
    return highReq
      ? `Mesmo defendendo investimento alto, R$ ${reqBudgetM}M passa demais do equilíbrio. Vamos ajustar o plano.`
      : `Esse orçamento é tímido demais para manter o clube competitivo em campo!`;
  }

  if (director.id === 'marketing_vp') {
    if (vote === 'sim') {
      return `A meta de ${popTarget}% impulsiona sócios-torcedores e valoriza nossa camisa para novos patrocinadores.`;
    }
    if (vote === 'indeciso') {
      return `Se entregarmos reforços e subirmos a meta de popularidade, consigo vender uma campanha forte no mercado.`;
    }
    return boldGoal
      ? `A meta é boa, mas o plano de comunicação e verba não sustentam essa expectativa ainda.`
      : `Uma meta de ${popTarget}% é pouco ambiciosa para engajar a torcida e atrair patrocínio máster.`;
  }

  // fan_rep
  if (vote === 'sim') {
    return `A arquibancada apoia! Verba de R$ ${reqBudgetM}M e compromisso de ${popTarget}% mostram ambição real.`;
  }
  if (vote === 'indeciso') {
    return `A torcida quer prova na prática: prometa reforços e assuma meta acima de ${Math.min(92, state.fanApproval + 5)}%.`;
  }
  return `O torcedor não aceita discurso morno nem arrocho sem resultado. Precisamos de metas mais firmes!`;
}

export function evaluateBoardProposal(
  state: PresidentCareerState,
  params: BoardProposalParams
): BoardProposalEvaluation {
  const directors = ensureBoardDirectors(state);
  const strat =
    BOARD_STRATEGY_OPTIONS.find((s) => s.id === params.strategy) ?? BOARD_STRATEGY_OPTIONS[0];

  const liquidityBase = state.clubCashM * 0.7 + state.reputation * 0.35 - state.debtM * 0.14;
  const recommendedMaxBudgetM = Math.max(
    12,
    Math.min(110, Math.round(liquidityBase + strat.budgetTolerance * 0.55))
  );

  const budgetRatio = params.requestedBudgetM / Math.max(10, recommendedMaxBudgetM);
  const popularityStretch = params.popularityTarget - state.fanApproval; // positive = harder/bolder promise
  const deadlinePressure = (6 - params.deadlineMonths) * 2.5;

  const votes: DirectorVoteEvaluation[] = directors.map((d) => {
    let score = d.trust * 0.72 + state.boardApproval * 0.28;

    // Fiscal impact (negative when requesting above recommended budget)
    if (budgetRatio > 1) {
      const excess = (budgetRatio - 1) * 58;
      score -= excess * (0.4 + Math.max(0, d.biasFiscal) * 0.9);
      score += (budgetRatio - 1) * 14 * Math.max(0, d.biasBudget);
    } else {
      const saved = (1 - budgetRatio) * 22;
      score += saved * Math.max(0, d.biasFiscal);
      // Football VP & Fan Rep dislike overly stingy budget asks
      if (budgetRatio < 0.55 && d.biasBudget > 0.5) {
        score -= (0.55 - budgetRatio) * 40;
      }
    }

    // Popularity target impact
    if (popularityStretch >= 0) {
      score += Math.min(18, popularityStretch * 1.15) * Math.max(0.15, d.biasPopularity);
    } else {
      // Lowering or setting target below current approval disappoints fan/marketing reps
      score += popularityStretch * 1.35 * Math.max(0.2, d.biasPopularity);
    }

    // Strategy synergy
    score +=
      strat.fiscalBonus * Math.max(0, d.biasFiscal) +
      strat.popularityBonus * Math.max(0, d.biasPopularity);

    // Slight bonus for shorter realistic deadlines when fiscal is tight
    if (d.biasFiscal > 0.5) score += deadlinePressure * 0.4;
    else if (d.biasPopularity > 0.5) score += Math.max(0, -deadlinePressure * 0.3);

    const clamped = Math.max(5, Math.min(99, Math.round(score)));
    const vote: 'sim' | 'indeciso' | 'nao' =
      clamped >= 62 ? 'sim' : clamped >= 46 ? 'indeciso' : 'nao';

    return {
      director: d,
      supportScore: clamped,
      vote,
      quote: buildDirectorQuote(
        d,
        vote,
        params.requestedBudgetM,
        params.popularityTarget,
        recommendedMaxBudgetM,
        state
      ),
    };
  });

  const votesFor = votes.filter((v) => v.vote === 'sim').length;
  const votesUndecided = votes.filter((v) => v.vote === 'indeciso').length;
  const votesAgainst = votes.filter((v) => v.vote === 'nao').length;

  const effectiveSupport = votesFor + votesUndecided * 0.45;
  const outcome: 'aprovado' | 'contraproposta' | 'rejeitado' =
    votesFor >= 4 ? 'aprovado' : votesFor === 3 || effectiveSupport >= 2.8 ? 'contraproposta' : 'rejeitado';

  const counterOfferBudgetM = Math.max(
    8,
    Math.round(
      Math.min(params.requestedBudgetM * 0.82, Math.max(recommendedMaxBudgetM * 0.95, 10))
    )
  );
  const counterOfferPopularityTarget = Math.min(
    95,
    Math.max(50, params.popularityTarget + (popularityStretch < 6 ? 4 : 2))
  );

  const bonusCashM =
    Math.round(
      (4 + Math.max(0, params.popularityTarget - 55) * 0.25 + params.requestedBudgetM * 0.08) * 10
    ) / 10;
  const penaltyBoard = Math.max(6, Math.min(18, Math.round(6 + params.requestedBudgetM * 0.14)));

  return {
    votes,
    votesFor,
    votesUndecided,
    votesAgainst,
    outcome,
    counterOfferBudgetM,
    counterOfferPopularityTarget,
    bonusCashM,
    penaltyBoard,
    recommendedMaxBudgetM,
  };
}

export function commitBoardMeetingResult(
  state: PresidentCareerState,
  params: BoardProposalParams,
  evaluation: BoardProposalEvaluation,
  mode: 'accept_primary' | 'accept_counter' | 'walk_away'
): PresidentCareerState {
  const monthTag = `${MONTH_LABELS_PT[state.monthIndex]}/${state.seasonYear}`;
  const strat =
    BOARD_STRATEGY_OPTIONS.find((s) => s.id === params.strategy) ?? BOARD_STRATEGY_OPTIONS[0];
  const directors = ensureBoardDirectors(state);

  const granted =
    mode === 'accept_primary'
      ? params.requestedBudgetM
      : mode === 'accept_counter'
      ? evaluation.counterOfferBudgetM
      : 0;
  const targetPop =
    mode === 'accept_counter' ? evaluation.counterOfferPopularityTarget : params.popularityTarget;
  const isSigned = mode === 'accept_primary' || mode === 'accept_counter';

  // Council injects a credit/reserve share directly into cash so signing has immediate tangible power
  const cashBoostM = isSigned ? Math.round(granted * 0.35 * 10) / 10 : 0;
  const newDebtDeltaM = isSigned && granted > evaluation.recommendedMaxBudgetM
    ? Math.round((granted - evaluation.recommendedMaxBudgetM) * 0.25 * 10) / 10
    : 0;

  const updatedDirectors: BoardDirectorProfile[] = directors.map((d) => {
    const v = evaluation.votes.find((item) => item.director.id === d.id);
    const shift =
      mode === 'walk_away'
        ? -2
        : v?.vote === 'sim'
        ? 4
        : v?.vote === 'indeciso'
        ? 1
        : -3;
    return { ...d, trust: Math.max(10, Math.min(100, d.trust + shift)) };
  });

  const recordOutcome: BoardMeetingRecord['outcome'] =
    mode === 'accept_primary'
      ? 'aprovado'
      : mode === 'accept_counter'
      ? 'contraproposta'
      : 'rejeitado';

  const summaryText = isSigned
    ? mode === 'accept_primary'
      ? `Orçamento de R$ ${granted}M aprovado (${evaluation.votesFor}x${evaluation.votesAgainst}) com meta de ${targetPop}% de popularidade em ${params.deadlineMonths} meses.`
      : `Contraproposta aceita: R$ ${granted}M liberados com meta de ${targetPop}% de popularidade em ${params.deadlineMonths} meses.`
    : `Reunião encerrada sem acordo (${evaluation.votesFor}x${evaluation.votesAgainst}). Conselho pediu proposta mais realista.`;

  const record: BoardMeetingRecord = {
    id: `meet-${Date.now()}`,
    monthLabel: monthTag,
    strategy: params.strategy,
    requestedBudgetM: params.requestedBudgetM,
    approvedBudgetM: granted,
    popularityTarget: targetPop,
    deadlineMonths: params.deadlineMonths,
    votesFor: evaluation.votesFor,
    votesAgainst: evaluation.votesAgainst,
    outcome: recordOutcome,
    summary: summaryText,
  };

  const agreement: BoardAgreementState | null = isSigned
    ? {
        id: `agr-${Date.now()}`,
        signedAtLabel: monthTag,
        strategy: params.strategy,
        transferBudgetGrantedM: granted,
        popularityTarget: targetPop,
        initialFanApproval: state.fanApproval,
        deadlineMonthsTotal: params.deadlineMonths,
        deadlineMonthsLeft: params.deadlineMonths,
        bonusCashM: evaluation.bonusCashM,
        penaltyBoard: evaluation.penaltyBoard,
        status: 'active',
      }
    : state.activeAgreement ?? null;

  const nextState: PresidentCareerState = {
    ...state,
    clubCashM: Math.round((state.clubCashM + cashBoostM) * 10) / 10,
    debtM: Math.round((state.debtM + newDebtDeltaM) * 10) / 10,
    transferBudgetM: Math.round(((state.transferBudgetM ?? 0) + granted) * 10) / 10,
    boardApproval: Math.max(
      5,
      Math.min(100, state.boardApproval + (isSigned ? strat.boardDeltaOnWin : -3))
    ),
    fanApproval: Math.max(
      5,
      Math.min(100, state.fanApproval + (isSigned ? strat.fanDeltaOnWin : -2))
    ),
    boardDirectors: updatedDirectors,
    activeAgreement: agreement,
    boardMeetings: [record, ...(state.boardMeetings ?? [])].slice(0, 12),
    lastBoardMeetingMonthKey: `${state.seasonYear}-${state.monthIndex}`,
    logs: [
      {
        id: `board-log-${Date.now()}`,
        monthLabel: monthTag,
        text: isSigned
          ? `Conselho aprovou verba de R$ ${granted}M (+R$ ${cashBoostM.toFixed(1)}M em caixa imediato) · Meta: ${targetPop}% de torcida.`
          : `Reunião com o Conselho sem acordo (placar ${evaluation.votesFor}x${evaluation.votesAgainst}).`,
        tone: (isSigned ? 'positive' : 'negative') as 'positive' | 'negative',
      },
      ...state.logs,
    ].slice(0, 20),
  };
  return upsertCurrentApprovalPoint(
    nextState,
    isSigned
      ? `Acordo no Conselho: R$ ${granted}M`
      : `Reunião sem acordo (${evaluation.votesFor}x${evaluation.votesAgainst})`
  );
}

export function claimActiveAgreementBonus(state: PresidentCareerState): PresidentCareerState {
  const agr = state.activeAgreement;
  if (!agr || agr.status !== 'active' || state.fanApproval < agr.popularityTarget) return state;
  const monthTag = `${MONTH_LABELS_PT[state.monthIndex]}/${state.seasonYear}`;
  const nextState: PresidentCareerState = {
    ...state,
    clubCashM: Math.round((state.clubCashM + agr.bonusCashM) * 10) / 10,
    boardApproval: Math.min(100, state.boardApproval + 9),
    reputation: Math.min(100, state.reputation + 4),
    activeAgreement: { ...agr, status: 'met' },
    logs: [
      {
        id: `agree-early-${Date.now()}`,
        monthLabel: monthTag,
        text: `Meta de popularidade (${agr.popularityTarget}%) entregue antes do prazo! Bônus do Conselho: +R$ ${agr.bonusCashM.toFixed(1)}M!`,
        tone: 'positive' as const,
      },
      ...state.logs,
    ].slice(0, 20),
  };
  return upsertCurrentApprovalPoint(nextState, `Bônus de popularidade resgatado`);
}

// ============================================================
// EVOLUÇÃO DA POPULARIDADE & APROVAÇÃO DA TORCIDA
// ============================================================

export function computePopularityValue(
  fanApproval: number,
  boardApproval: number,
  reputation: number
): number {
  return Math.max(
    5,
    Math.min(100, Math.round(fanApproval * 0.45 + boardApproval * 0.35 + reputation * 0.2))
  );
}

export function computePresidentPopularity(state: PresidentCareerState): number {
  return computePopularityValue(state.fanApproval, state.boardApproval, state.reputation);
}

export function upsertCurrentApprovalPoint(
  state: PresidentCareerState,
  note?: string
): PresidentCareerState {
  const key = `${state.seasonYear}-${state.monthIndex}`;
  const shortYear = String(state.seasonYear).slice(-2);
  const point: PresidentApprovalPoint = {
    key,
    seasonYear: state.seasonYear,
    monthIndex: state.monthIndex,
    monthLabel: `${MONTH_LABELS_PT[state.monthIndex]}/${shortYear}`,
    presidentPopularity: computePresidentPopularity(state),
    fanApproval: Math.round(state.fanApproval),
    boardApproval: Math.round(state.boardApproval),
    reputation: Math.round(state.reputation),
    note,
  };
  const existing = state.approvalHistory ?? [];
  const idx = existing.findIndex((p) => p.key === key);
  const next =
    idx >= 0
      ? existing.map((p, i) => (i === idx ? { ...point, note: note ?? p.note } : p))
      : [...existing, point].slice(-36);
  return { ...state, approvalHistory: next };
}

export function ensureApprovalHistory(state: PresidentCareerState): PresidentApprovalPoint[] {
  const list = state.approvalHistory;
  if (list && list.length > 0) return list;
  const shortYear = String(state.seasonYear).slice(-2);
  return [
    {
      key: `${state.seasonYear}-${state.monthIndex}`,
      seasonYear: state.seasonYear,
      monthIndex: state.monthIndex,
      monthLabel: `${MONTH_LABELS_PT[state.monthIndex]}/${shortYear}`,
      presidentPopularity: computePresidentPopularity(state),
      fanApproval: Math.round(state.fanApproval),
      boardApproval: Math.round(state.boardApproval),
      reputation: Math.round(state.reputation),
      note: 'Posição atual',
    },
  ];
}

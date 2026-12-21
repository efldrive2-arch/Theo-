import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Binoculars,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  Handshake,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  TrendingUp,
  UserCheck,
  UserPlus,
  History,
  Clock,
  Lock,
  X,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import {
  ScoutSearchFilters,
  areRivalClubs,
  computeSquadMonthlyWageMillions,
  evaluateAgentContractOffer,
  evaluateClubTransferOffer,
  formatClubDivisionLabel,
  generateFreeAgents,
  generateOfferForListedPlayer,
  generateTransferMarket,
  getPlayerScoutKey,
  searchAllClubsForScouting,
} from '../data/careerUtils';
import {
  CareerNewsItem,
  CareerState,
  Club,
  FinancialLedgerEntry,
  PlayerPosition,
  SquadPlayer,
  TransferLedgerEntry,
  TransferTarget,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { PlayerRadarChart } from './PlayerRadarChart';

interface TransferMarketPanelProps {
  career: CareerState;
  activeClub: Club;
  onUpdateCareer: (next: CareerState) => void;
}

type MarketSubTab = 'featured' | 'scout' | 'livres' | 'shortlist' | 'sell' | 'historico';

const POSITIONS: ('ALL' | PlayerPosition)[] = ['ALL', 'GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MEI', 'ATA'];

const formatDivLabel = (c: Club | undefined): string => {
  if (!c) return 'Mundo';
  return formatClubDivisionLabel(c);
};

export const TransferMarketPanel: React.FC<TransferMarketPanelProps> = ({
  career,
  activeClub,
  onUpdateCareer,
}) => {
  const [subTab, setSubTab] = useState<MarketSubTab>('scout');
  const [notice, setNotice] = useState<string | null>(null);

  // Featured Market Filters
  const [featuredQuery, setFeaturedQuery] = useState('');
  const [featuredPos, setFeaturedPos] = useState<'ALL' | PlayerPosition>('ALL');

  // Brazil-Wide Scout Network Filters
  const [scoutFilters, setScoutFilters] = useState<ScoutSearchFilters>({
    query: '',
    division: 'Todos',
    clubId: 'ALL',
    position: 'ALL',
    ageGroup: 'ALL',
    minOvr: 64,
    focusAttr: 'rating',
  });

  // Negotiation Room Modal States
  const [dealTarget, setDealTarget] = useState<TransferTarget | null>(null);
  const [dealMode, setDealMode] = useState<'buy' | 'loan' | 'clause' | 'precontract'>('buy');
  const [isFreeAgentDeal, setIsFreeAgentDeal] = useState(false);
  const [patience, setPatience] = useState(3);
  const [blockedTargetIds, setBlockedTargetIds] = useState<Record<string, boolean>>({});

  // Club Stage
  const [offerFee, setOfferFee] = useState(0);
  const [swapPlayerId, setSwapPlayerId] = useState<string>('');
  const [sellOnPct, setSellOnPct] = useState<number>(0);
  const [loanBuyOption, setLoanBuyOption] = useState<number>(0);
  const [exClubClause, setExClubClause] = useState<boolean>(false);
  const [goalBonusClause, setGoalBonusClause] = useState<boolean>(false);
  const [titleBonusClause, setTitleBonusClause] = useState<boolean>(false);
  const [buybackClause, setBuybackClause] = useState<boolean>(false);
  const [clubAccepted, setClubAccepted] = useState(false);
  const [clubFeedback, setClubFeedback] = useState<{
    status: 'accepted' | 'counter' | 'rejected';
    message: string;
    counterFee?: number;
  } | null>(null);

  const transferWindowOpen = career.transferWindowOpen !== false;
  const transferWindowRoundsLeft = career.transferWindowRoundsLeft ?? 6;
  const currentMonthlyWage = useMemo(
    () => computeSquadMonthlyWageMillions(career.squad),
    [career.squad]
  );
  const wageCapMillions = career.wageCapMillions ?? Math.max(8, Number((currentMonthlyWage * 1.45).toFixed(2)));
  const freeAgentsList = useMemo(() => {
    const ownedNames = new Set(career.squad.map((p) => p.name.toLowerCase()));
    return generateFreeAgents(activeClub).filter((fa) => !ownedNames.has(fa.player.name.toLowerCase()));
  }, [activeClub, career.squad]);

  // Agent / Contract Stage
  const [offerWage, setOfferWage] = useState(0);
  const [offerYears, setOfferYears] = useState(3);
  const [offerRole, setOfferRole] = useState<'Titular Absoluto' | 'Rodízio' | 'Promessa'>('Titular Absoluto');
  const [signingBonus, setSigningBonus] = useState(0);
  const [agentAccepted, setAgentAccepted] = useState(false);
  const [agentFeedback, setAgentFeedback] = useState<{
    status: 'accepted' | 'counter' | 'rejected';
    message: string;
    counterWage?: number;
  } | null>(null);

  const scoutingPoints = career.scoutingPoints ?? 5;
  const scoutedKeys = career.scoutedTargetKeys ?? [];
  const scoutedSet = useMemo(() => new Set(scoutedKeys), [scoutedKeys]);
  const shortlistedTargets = career.shortlistedTargets ?? [];
  const shortlistIds = useMemo(() => new Set(shortlistedTargets.map((t) => t.id)), [shortlistedTargets]);
  const incomingOffers = career.incomingOffers ?? [];

  const isTargetScouted = (t: TransferTarget): boolean => {
    return Boolean(t.scouted || scoutedSet.has(getPlayerScoutKey(t.fromClubId, t.player)));
  };

  // Best current player in user's squad at the same position for comparison
  const getStarterComparison = (target: TransferTarget): SquadPlayer | null => {
    const samePos = career.squad
      .filter((p) => p.position === target.player.position)
      .sort((a, b) => b.rating - a.rating);
    return samePos[0] ?? null;
  };

  const clubsForDropdown = useMemo(() => {
    return CLUBS.filter((c) => {
      if (c.id === career.clubId) return false;
      if (scoutFilters.division === 'Todos') return true;
      if (scoutFilters.division === 'internacional') return Boolean(c.isWorldClub);
      return !c.isWorldClub && (c.nationalDivision ?? 'A') === scoutFilters.division;
    }).sort((a, b) => b.rating.ovr - a.rating.ovr);
  }, [career.clubId, scoutFilters.division]);

  const scoutResults = useMemo(() => {
    return searchAllClubsForScouting(career.clubId, career.strategy, scoutFilters, scoutedKeys);
  }, [career.clubId, career.strategy, scoutFilters, scoutedKeys]);

  const filteredFeatured = useMemo(() => {
    const q = featuredQuery.trim().toLowerCase();
    return career.transferMarket.filter((t) => {
      if (featuredPos !== 'ALL' && t.player.position !== featuredPos) return false;
      if (!q) return true;
      const origin = CLUBS_BY_ID[t.fromClubId];
      return (
        t.player.name.toLowerCase().includes(q) ||
        (origin?.name.toLowerCase().includes(q) ?? false) ||
        (origin?.state.toLowerCase().includes(q) ?? false)
      );
    });
  }, [career.transferMarket, featuredPos, featuredQuery]);

  // Scout a target (costs 1 Scouting Point)
  const handleScoutPlayer = (target: TransferTarget) => {
    if (isTargetScouted(target)) return;
    if (scoutingPoints <= 0) {
      setNotice('Sem Pontos de Olheiro no momento. Jogue ou simule uma rodada para ganhar mais relatórios!');
      return;
    }

    const key = getPlayerScoutKey(target.fromClubId, target.player);
    const nextScoutedKeys = Array.from(new Set([...scoutedKeys, key]));
    const updatedTarget: TransferTarget = { ...target, scouted: true };

    onUpdateCareer({
      ...career,
      scoutingPoints: scoutingPoints - 1,
      scoutedTargetKeys: nextScoutedKeys,
      transferMarket: career.transferMarket.map((item) =>
        item.id === target.id ? { ...item, scouted: true } : item
      ),
      shortlistedTargets: shortlistedTargets.map((item) =>
        item.id === target.id ? { ...item, scouted: true } : item
      ),
    });

    if (dealTarget && dealTarget.id === target.id) {
      setDealTarget(updatedTarget);
    }
    setNotice(`Relatório completo concluído para ${target.player.name}! Potencial, multa e interesse revelados.`);
  };

  const handleToggleShortlist = (target: TransferTarget) => {
    const exists = shortlistIds.has(target.id);
    const nextShortlist = exists
      ? shortlistedTargets.filter((t) => t.id !== target.id)
      : [{ ...target, shortlisted: true, scouted: isTargetScouted(target) }, ...shortlistedTargets];
    onUpdateCareer({
      ...career,
      shortlistedTargets: nextShortlist,
    });
  };

  const openNegotiationRoom = (target: TransferTarget, asFreeAgent = false) => {
    if (!transferWindowOpen && !asFreeAgent) {
      setNotice('Janela de transferências fechada no momento! Jogadores livres ainda podem ser contratados na aba "Livres".');
      return;
    }
    if (blockedTargetIds[target.id]) {
      setNotice(`As conversas com ${CLUBS_BY_ID[target.fromClubId]?.shortName ?? 'o clube'} por ${target.player.name} foram encerradas nesta janela.`);
      return;
    }
    const isRival = !asFreeAgent && areRivalClubs(career.clubId, target.fromClubId);
    setDealTarget(target);
    setIsFreeAgentDeal(asFreeAgent);
    setDealMode(asFreeAgent ? 'buy' : isRival ? 'clause' : target.contractYears <= 1 ? 'precontract' : 'buy');
    setPatience(3);
    setOfferFee(asFreeAgent ? 0 : target.fee);
    setSwapPlayerId('');
    setSellOnPct(0);
    setLoanBuyOption(Math.round(target.fee * 1.12 * 10) / 10);
    setExClubClause(false);
    setGoalBonusClause(false);
    setTitleBonusClause(false);
    setBuybackClause(false);
    setClubAccepted(asFreeAgent);
    setClubFeedback(
      asFreeAgent
        ? {
            status: 'accepted',
            message: `${target.player.name} está livre no mercado (R$ 0M de passe). Negocie apenas salário e tempo de contrato.`,
          }
        : isRival
        ? {
            status: 'counter',
            message: `Rivalidade histórica! O ${CLUBS_BY_ID[target.fromClubId]?.shortName ?? 'rival'} recusa negociação amigável — liberação apenas via multa rescisória.`,
          }
        : null
    );

    setOfferWage(target.wage);
    setOfferYears(Math.min(5, Math.max(2, target.contractYears || 2)));
    setOfferRole(target.preferredRole ?? 'Titular Absoluto');
    setSigningBonus(0);
    setAgentAccepted(false);
    setAgentFeedback(null);
  };

  const selectedSwapPlayer = useMemo(
    () => career.squad.find((p) => (p.id ?? `${career.clubId}-p-${p.number}`) === swapPlayerId) ?? null,
    [career.clubId, career.squad, swapPlayerId]
  );

  const swappableSquadPlayers = useMemo(() => {
    if (career.squad.length <= 12) return [];
    return career.squad.filter((p) => !p.isCustomPlayer && !p.onLoanFromClubId);
  }, [career.squad]);

  const handleProposeToClub = () => {
    if (!dealTarget || patience <= 0 || isFreeAgentDeal) return;
    const seller = CLUBS_BY_ID[dealTarget.fromClubId];
    const isRival = areRivalClubs(career.clubId, dealTarget.fromClubId);

    if (isRival && dealMode !== 'clause') {
      setClubFeedback({
        status: 'rejected',
        message: `${seller?.shortName ?? 'Rival'} bloqueou vendas diretas para o ${activeClub.shortName} por rivalidade histórica. Apenas a multa rescisória libera o atleta.`,
      });
      return;
    }

    if (dealMode === 'precontract') {
      if (dealTarget.contractYears > 1) {
        setClubFeedback({
          status: 'rejected',
          message: `Pré-contrato disponível apenas no último ano de vínculo (atual: ${dealTarget.contractYears} anos).`,
        });
        return;
      }
      setClubAccepted(true);
      setClubFeedback({
        status: 'accepted',
        message: `Pré-contrato autorizado sem taxa de transferência! Acerte o salário com o empresário de ${dealTarget.player.name}.`,
      });
      return;
    }

    if (dealMode === 'loan') {
      const loanCost = dealTarget.loanFee ?? Math.max(0.4, Math.round(dealTarget.fee * 0.22 * 10) / 10);
      if (career.budgetMillions < loanCost) {
        setClubFeedback({
          status: 'rejected',
          message: `Caixa insuficiente (R$ ${career.budgetMillions.toFixed(1)}M) para taxa de empréstimo de R$ ${loanCost.toFixed(1)}M.`,
        });
        return;
      }
      setClubAccepted(true);
      setClubFeedback({
        status: 'accepted',
        message: `${seller?.shortName ?? 'Clube'} aceitou liberar ${dealTarget.player.name} por empréstimo de 1 temporada (R$ ${loanCost.toFixed(1)}M). Agora acerte o salário com o jogador!`,
      });
      return;
    }

    if (dealMode === 'clause') {
      if (career.budgetMillions < dealTarget.releaseClause) {
        setClubFeedback({
          status: 'rejected',
          message: `Caixa insuficiente para pagar a multa integral de R$ ${dealTarget.releaseClause.toFixed(1)}M.`,
        });
        return;
      }
      setClubAccepted(true);
      setClubFeedback({
        status: 'accepted',
        message: `Multa rescisória de R$ ${dealTarget.releaseClause.toFixed(1)}M ativada! ${seller?.shortName ?? 'Clube'} não pode impedir a saída — negocie o contrato com o atleta.`,
      });
      return;
    }

    if (career.budgetMillions < offerFee) {
      setClubFeedback({
        status: 'rejected',
        message: `Seu caixa atual (R$ ${career.budgetMillions.toFixed(1)}M) é menor que o valor em dinheiro ofertado.`,
      });
      return;
    }

    const res = evaluateClubTransferOffer({
      target: dealTarget,
      sellerClub: seller,
      offerFee,
      swapPlayer: selectedSwapPlayer,
      sellOnPct,
      isScouted: isTargetScouted(dealTarget),
    });

    setClubFeedback({
      status: res.status,
      message: res.message,
      counterFee: res.counterFee,
    });

    if (res.status === 'accepted') {
      setClubAccepted(true);
    } else {
      const nextPatience = patience - 1;
      setPatience(nextPatience);
      if (nextPatience <= 0) {
        setBlockedTargetIds((prev) => ({ ...prev, [dealTarget.id]: true }));
        setClubFeedback({
          status: 'rejected',
          message: `${seller?.shortName ?? 'A diretoria'} perdeu a paciência e encerrou as negociações por ${dealTarget.player.name}.`,
        });
      }
    }
  };

  const handleProposeToAgent = () => {
    if (!dealTarget || patience <= 0) return;
    const addedWageM = (dealMode === 'loan' ? offerWage * 0.7 : offerWage) / 1000;
    if (currentMonthlyWage + addedWageM > wageCapMillions) {
      setAgentFeedback({
        status: 'rejected',
        message: `Teto salarial da diretoria estourado (${(currentMonthlyWage + addedWageM).toFixed(2)}M / limite R$ ${wageCapMillions.toFixed(2)}M/mês). Reduza o salário ou libere atletas.`,
      });
      return;
    }
    if (career.budgetMillions < signingBonus) {
      setAgentFeedback({
        status: 'rejected',
        message: 'Orçamento insuficiente para cobrir as luvas oferecidas.',
      });
      return;
    }

    const res = evaluateAgentContractOffer({
      target: dealTarget,
      wage: offerWage,
      years: offerYears,
      role: offerRole,
      signingBonusMillions: signingBonus,
    });

    setAgentFeedback({
      status: res.status,
      message: res.message,
      counterWage: res.counterWage,
    });

    if (res.status === 'accepted') {
      setAgentAccepted(true);
    } else {
      const nextPatience = patience - 1;
      setPatience(nextPatience);
      if (nextPatience <= 0) {
        setBlockedTargetIds((prev) => ({ ...prev, [dealTarget.id]: true }));
        setAgentFeedback({
          status: 'rejected',
          message: `O empresário de ${dealTarget.player.name} retirou o atleta da mesa após impasses na negociação.`,
        });
      }
    }
  };

  const handleFinalizeDeal = () => {
    if (!dealTarget || !clubAccepted || !agentAccepted) return;
    const seller = CLUBS_BY_ID[dealTarget.fromClubId];

    const usedNumbers = new Set(career.squad.map((p) => p.number));
    let num = dealTarget.player.number;
    while (usedNumbers.has(num)) num = (num % 98) + 1;

    const cashFee = isFreeAgentDeal || dealMode === 'precontract'
      ? 0
      : dealMode === 'loan'
      ? dealTarget.loanFee ?? Math.max(0.4, Math.round(dealTarget.fee * 0.22 * 10) / 10)
      : dealMode === 'clause'
      ? dealTarget.releaseClause
      : offerFee;

    const totalUpfrontCost = Math.round((cashFee + signingBonus) * 10) / 10;
    if (career.budgetMillions < totalUpfrontCost) {
      setAgentFeedback({
        status: 'rejected',
        message: `Custo total (R$ ${totalUpfrontCost.toFixed(1)}M) excede o caixa disponível (R$ ${career.budgetMillions.toFixed(1)}M).`,
      });
      return;
    }

    const newPlayer: SquadPlayer = {
      ...dealTarget.player,
      id: `${dealMode === 'loan' ? 'loan' : 'signed'}-${dealTarget.id}-${Date.now()}`,
      number: num,
      contractYears: dealMode === 'loan' ? 1 : offerYears,
      wageThousands: dealMode === 'loan' ? Math.round(offerWage * 0.7) : offerWage,
      releaseClauseMillions:
        dealMode === 'loan'
          ? dealTarget.releaseClause
          : Math.round(Math.max(dealTarget.fee || 2, cashFee || 2) * 2.25 * 10) / 10,
      sellOnPct: dealMode === 'buy' ? sellOnPct : undefined,
      buyOptionMillions: dealMode === 'loan' ? loanBuyOption : undefined,
      buybackMillions: buybackClause ? Math.round(Math.max(2, cashFee) * 1.45 * 10) / 10 : undefined,
      goalBonusMillions: goalBonusClause ? 0.4 : undefined,
      titleBonusMillions: titleBonusClause ? 0.6 : undefined,
      promisedRole: offerRole,
      onLoanFromClubId: dealMode === 'loan' ? dealTarget.fromClubId : null,
      loanSeasonsLeft: dealMode === 'loan' ? 1 : undefined,
      stamina: 96,
      morale: 86,
    };

    const nextSquad =
      dealMode === 'buy' && !isFreeAgentDeal && selectedSwapPlayer
        ? [
            newPlayer,
            ...career.squad.filter(
              (p) => (p.id ?? `${career.clubId}-p-${p.number}`) !== swapPlayerId
            ),
          ]
        : [newPlayer, ...career.squad];

    const counterpartyShort = isFreeAgentDeal ? 'Passe Livre' : seller?.shortName ?? 'Clube';
    const ledgerEntry: TransferLedgerEntry = {
      id: `tl-${Date.now()}`,
      seasonYear: career.seasonYear,
      type: isFreeAgentDeal
        ? 'livre'
        : dealMode === 'loan'
        ? 'emprestimo'
        : 'compra',
      playerName: dealTarget.player.name,
      clubShort: counterpartyShort,
      amountMillions: totalUpfrontCost,
      notes:
        dealMode === 'precontract'
          ? 'Pré-Contrato'
          : dealMode === 'clause'
          ? 'Multa Rescisória'
          : `${dealTarget.player.position} (${dealTarget.player.rating})`,
    };

    const finEntry: FinancialLedgerEntry | null =
      totalUpfrontCost > 0
        ? {
            id: `fin-tr-${Date.now()}`,
            seasonYear: career.seasonYear,
            round: career.seasonState.currentRound,
            category: 'mercado',
            description: `Contratação: ${dealTarget.player.name} (${counterpartyShort})`,
            deltaMillions: -totalUpfrontCost,
          }
        : null;

    const headline =
      isFreeAgentDeal
        ? `PASSE LIVRE! ${dealTarget.player.name} assina sem custos com o ${activeClub.shortName}`
        : dealMode === 'precontract'
        ? `PRÉ-CONTRATO: ${activeClub.shortName} garante ${dealTarget.player.name} a custo zero`
        : dealMode === 'loan'
        ? `FECHADO! ${dealTarget.player.name} chega por empréstimo ao ${activeClub.shortName}`
        : `OFICIAL: ${activeClub.name} anuncia contratação de ${dealTarget.player.name}!`;

    const summary =
      isFreeAgentDeal
        ? `Atleta livre assina por ${offerYears} ano(s) com salário de R$ ${offerWage}k/mês.`
        : dealMode === 'loan'
        ? `Acordo de 1 temporada com ${seller?.name ?? 'clube brasileiro'} por R$ ${cashFee.toFixed(1)}M.`
        : `Negócio fechado por R$ ${cashFee.toFixed(1)}M${selectedSwapPlayer ? ` + ${selectedSwapPlayer.name} na troca` : ''}${sellOnPct > 0 ? ` (${sellOnPct}% revenda)` : ''}, contrato de ${offerYears} ano(s) como ${offerRole}.`;

    const newsItem: CareerNewsItem = {
      id: `news-tr-${Date.now()}`,
      category: 'transferencia',
      source: dealMode === 'clause' ? 'ge' : 'Transfermarkt BR',
      headline,
      summary,
      clubId: career.clubId,
      timestamp: 'Agora',
    };

    onUpdateCareer({
      ...career,
      budgetMillions: Math.round((career.budgetMillions - totalUpfrontCost) * 10) / 10,
      squad: nextSquad,
      transferMarket: career.transferMarket.filter((t) => t.id !== dealTarget.id),
      shortlistedTargets: shortlistedTargets.filter((t) => t.id !== dealTarget.id),
      transferHistory: [ledgerEntry, ...(career.transferHistory ?? [])].slice(0, 60),
      financialLedger: finEntry
        ? [finEntry, ...(career.financialLedger ?? [])].slice(0, 80)
        : career.financialLedger,
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    });

    setNotice(`${dealTarget.player.name} agora faz parte do elenco do ${activeClub.shortName}!`);
    setDealTarget(null);
  };

  const handleRespondIncomingOffer = (offerId: string, accept: boolean) => {
    const offer = incomingOffers.find((o) => o.id === offerId);
    if (!offer) return;
    const remainingOffers = incomingOffers.filter((o) => o.id !== offerId);

    if (!accept || career.squad.length <= 11) {
      onUpdateCareer({ ...career, incomingOffers: remainingOffers });
      return;
    }

    const soldPlayer = career.squad.find((p) => p.id === offer.playerId || p.name === offer.playerName);
    const buyer = CLUBS_BY_ID[offer.fromClubId];
    const ledgerEntry: TransferLedgerEntry = {
      id: `tl-out-${Date.now()}`,
      seasonYear: career.seasonYear,
      type: offer.isLoanOffer ? 'emprestimo' : 'venda',
      playerName: offer.playerName,
      clubShort: buyer?.shortName ?? 'Clube',
      amountMillions: offer.offerFeeMillions,
      notes: `${soldPlayer?.position ?? 'MEI'} (${soldPlayer?.rating ?? 74})${offer.isLoanOffer ? ' · Saída' : ''}`,
    };
    const finEntry: FinancialLedgerEntry = {
      id: `fin-out-${Date.now()}`,
      seasonYear: career.seasonYear,
      round: career.seasonState.currentRound,
      category: 'mercado',
      description: `${offer.isLoanOffer ? 'Empréstimo' : 'Venda'}: ${offer.playerName} (${buyer?.shortName ?? 'Clube'})`,
      deltaMillions: offer.offerFeeMillions,
    };

    const newsItem: CareerNewsItem = {
      id: `news-out-${Date.now()}`,
      category: 'transferencia',
      source: 'Transfermarkt BR',
      headline: `${offer.playerName} deixa o ${activeClub.shortName} rumo ao ${buyer?.shortName ?? 'rival'}`,
      summary: `${offer.isLoanOffer ? 'Empréstimo fechado' : 'Venda definitiva'} rendeu R$ ${offer.offerFeeMillions.toFixed(1)}M aos cofres do clube.`,
      clubId: career.clubId,
      timestamp: 'Agora',
    };

    onUpdateCareer({
      ...career,
      budgetMillions: Math.round((career.budgetMillions + offer.offerFeeMillions) * 10) / 10,
      squad: career.squad.filter((p) => p.id !== offer.playerId && p.name !== offer.playerName),
      incomingOffers: remainingOffers,
      transferHistory: [ledgerEntry, ...(career.transferHistory ?? [])].slice(0, 60),
      financialLedger: [finEntry, ...(career.financialLedger ?? [])].slice(0, 80),
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    });
    setNotice(`Transferência concluída: +R$ ${offer.offerFeeMillions.toFixed(1)}M no caixa do clube.`);
  };

  const handleCounterIncomingOffer = (offerId: string) => {
    const offer = incomingOffers.find((o) => o.id === offerId);
    if (!offer) return;
    const acceptedBump = Math.random() < 0.72;
    if (!acceptedBump) {
      onUpdateCareer({
        ...career,
        incomingOffers: incomingOffers.filter((o) => o.id !== offerId),
      });
      setNotice(`O clube interessado não aceitou a contraproposta por ${offer.playerName} e encerrou a oferta.`);
      return;
    }
    const bumpedFee = Math.round(offer.offerFeeMillions * 1.18 * 10) / 10;
    onUpdateCareer({
      ...career,
      incomingOffers: incomingOffers.map((o) =>
        o.id === offerId ? { ...o, offerFeeMillions: bumpedFee } : o
      ),
    });
    setNotice(`Contraproposta aceita! Proposta por ${offer.playerName} subiu para R$ ${bumpedFee.toFixed(1)}M.`);
  };

  const handleListPlayerForOffers = (player: SquadPlayer, isLoan: boolean) => {
    if (career.squad.length <= 11) {
      setNotice('Elenco no limite mínimo (11 atletas). Contrate reforços antes de negociar saídas.');
      return;
    }
    const alreadyHasOffer = incomingOffers.some(
      (o) => o.playerId === (player.id ?? `${career.clubId}-p-${player.number}`) || o.playerName === player.name
    );
    if (alreadyHasOffer) {
      setNotice(`Já existe uma proposta aberta na mesa por ${player.name}.`);
      return;
    }

    const generated = generateOfferForListedPlayer(career.clubId, player, isLoan);
    const buyer = CLUBS_BY_ID[generated.fromClubId];
    onUpdateCareer({
      ...career,
      incomingOffers: [generated, ...incomingOffers],
    });
    setNotice(
      `${buyer?.shortName ?? 'Clube interessado'} enviou proposta de ${isLoan ? 'empréstimo' : 'compra'} por ${player.name}: R$ ${generated.offerFeeMillions.toFixed(1)}M!`
    );
  };

  const renderTargetCard = (t: TransferTarget) => {
    const origin = CLUBS_BY_ID[t.fromClubId];
    const scouted = isTargetScouted(t);
    const shortlisted = shortlistIds.has(t.id);
    const starter = getStarterComparison(t);
    const ovrDiff = starter ? t.player.rating - starter.rating : null;
    const isBlocked = Boolean(blockedTargetIds[t.id]);

    const estLow = Math.max(0.5, Math.round(t.fee * 0.82 * 10) / 10);
    const estHigh = Math.round(t.fee * 1.24 * 10) / 10;

    return (
      <div
        key={t.id}
        className={`p-4 rounded-xl bg-[#080e11] border flex flex-col justify-between gap-3 transition-colors ${
          scouted ? 'border-emerald-500/35' : 'border-white/10 hover:border-white/20'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayerAvatarPhoto
              name={t.player.name}
              clubName={origin?.name}
              playerPhotoUrl={t.player.playerPhotoUrl ?? t.player.photoUrl}
              number={t.player.number}
              primaryColor={origin?.colors.primary}
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{t.player.name}</div>
              <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                <span>{t.player.position}</span>
                <span>·</span>
                <span>{t.player.age ?? 24}a</span>
                <span>·</span>
                <span className="text-slate-200 font-medium">{origin?.shortName}</span>
                <span className="text-[10px] text-emerald-400">({formatDivLabel(origin)})</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleShortlist(t)}
              title={shortlisted ? 'Remover dos Observados' : 'Salvar nos Observados'}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                shortlisted
                  ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {shortlisted ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            </button>
            <div className="text-right">
              <span className="font-mono-tabular font-extrabold text-lg text-amber-400 block leading-none">
                {t.player.rating}
              </span>
              {scouted && (
                <span className="text-[10px] font-mono-tabular text-emerald-400 font-bold">
                  POT {t.player.potential ?? Math.min(94, t.player.rating + 4)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Attributes & Comparison */}
        <div className="flex items-center justify-between text-[11px] px-2 py-1.5 rounded bg-white/[0.03] border border-white/5">
          <div className="flex items-center gap-2 font-mono-tabular text-slate-300">
            <span>VEL <strong className="text-white">{t.player.pace}</strong></span>
            <span>FIN <strong className="text-white">{t.player.shooting}</strong></span>
            <span>PAS <strong className="text-white">{t.player.passing}</strong></span>
          </div>
          {ovrDiff !== null && (
            <span
              className={`font-mono-tabular font-bold ${
                ovrDiff > 0 ? 'text-emerald-400' : ovrDiff < 0 ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              {ovrDiff > 0 ? `+${ovrDiff}` : ovrDiff} vs {starter?.name.split(' ').slice(-1)[0]}
            </span>
          )}
        </div>

        {/* Scouted vs Unscouted Valuation */}
        {scouted ? (
          <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-300 bg-emerald-500/[0.06] border border-emerald-500/20 rounded-lg p-2">
            <span>Passe exato: <strong className="text-emerald-300">R$ {t.fee.toFixed(1)}M</strong></span>
            <span>Multa: <strong className="text-amber-300">R$ {t.releaseClause.toFixed(1)}M</strong></span>
            <span>Salário: <strong className="text-white">R$ {t.wage}k</strong></span>
            <span>
              Interesse:{' '}
              <strong
                className={
                  t.willingness === 'high'
                    ? 'text-emerald-400'
                    : t.willingness === 'low'
                    ? 'text-rose-400'
                    : 'text-amber-300'
                }
              >
                {t.willingness === 'high' ? 'Alto' : t.willingness === 'low' ? 'Baixo' : 'Médio'}
              </strong>
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-slate-400 bg-white/[0.03] border border-white/8 rounded-lg p-2">
            <span>Estimativa: <strong className="text-slate-200">R$ {estLow.toFixed(1)}M – {estHigh.toFixed(1)}M</strong></span>
            <span className="text-sky-300 font-semibold">Não observado</span>
          </div>
        )}

        <div className="flex gap-2">
          {!scouted && (
            <button
              type="button"
              disabled={scoutingPoints <= 0}
              onClick={() => handleScoutPlayer(t)}
              className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-bold text-xs cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Binoculars className="w-3.5 h-3.5" />
              Olheiro (-1)
            </button>
          )}
          <button
            type="button"
            disabled={isBlocked || !transferWindowOpen}
            onClick={() => openNegotiationRoom(t)}
            className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
          >
            {!transferWindowOpen ? <Lock className="w-3.5 h-3.5" /> : <Handshake className="w-3.5 h-3.5" />}
            {!transferWindowOpen
              ? 'Janela Fechada'
              : isBlocked
              ? 'Conversas Encerradas'
              : 'Negociar Acordo'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Negotiation Deal Room Modal */}
      {dealTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-[#0d1519] border border-white/15 p-5 md:p-6 max-h-[92vh] overflow-y-auto space-y-5">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <PlayerAvatarPhoto
                  name={dealTarget.player.name}
                  clubName={CLUBS_BY_ID[dealTarget.fromClubId]?.name}
                  playerPhotoUrl={dealTarget.player.playerPhotoUrl ?? dealTarget.player.photoUrl}
                  number={dealTarget.player.number}
                  primaryColor={CLUBS_BY_ID[dealTarget.fromClubId]?.colors.primary}
                  size="lg"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-extrabold text-2xl text-white">
                      {dealTarget.player.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono-tabular text-xs font-extrabold">
                      OVR {dealTarget.player.rating}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    {CLUBS_BY_ID[dealTarget.fromClubId] && (
                      <ClubCrest club={CLUBS_BY_ID[dealTarget.fromClubId]} size={18} />
                    )}
                    <span>{CLUBS_BY_ID[dealTarget.fromClubId]?.name}</span>
                    <span>·</span>
                    <span>{dealTarget.player.position}</span>
                    <span>·</span>
                    <span>{dealTarget.player.age ?? 24} anos</span>
                    <span>·</span>
                    <span>Contrato atual: {dealTarget.contractYears}a</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {/* Patience Meter */}
                <div className="px-3 py-1.5 rounded-lg bg-[#080e11] border border-white/10 text-xs">
                  <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">
                    Paciência na Mesa ({patience}/3)
                  </div>
                  <div className="flex gap-1">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`h-1.5 w-7 rounded-xs ${
                          step <= patience
                            ? patience === 1
                              ? 'bg-rose-500'
                              : 'bg-emerald-400'
                            : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDealTarget(null)}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Scout Report & Tactical Comparison */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl bg-[#080e11] border border-white/10 p-3">
                  <PlayerRadarChart
                    player={dealTarget.player}
                    accentColor={CLUBS_BY_ID[dealTarget.fromClubId]?.colors.primary || '#10b981'}
                    size={175}
                  />
                </div>

                {/* Scout Report Status */}
                <div className="rounded-xl bg-[#080e11] border border-white/10 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      <Binoculars className="w-3.5 h-3.5 text-sky-400" />
                      Relatório de Olheiro
                    </span>
                    {isTargetScouted(dealTarget) ? (
                      <span className="text-emerald-400 font-bold text-[11px]">Completo (-4% pedida)</span>
                    ) : (
                      <button
                        type="button"
                        disabled={scoutingPoints <= 0}
                        onClick={() => handleScoutPlayer(dealTarget)}
                        className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-bold text-[11px] cursor-pointer disabled:opacity-40"
                      >
                        Observar Agora (-1 pt)
                      </button>
                    )}
                  </div>

                  {isTargetScouted(dealTarget) ? (
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300 pt-1">
                      <div>
                        Potencial: <strong className="text-emerald-400">{dealTarget.player.potential ?? 86}</strong>
                      </div>
                      <div>
                        Papel ideal: <strong className="text-white">{dealTarget.preferredRole}</strong>
                      </div>
                      <div>
                        Multa: <strong className="text-amber-300">R$ {dealTarget.releaseClause.toFixed(1)}M</strong>
                      </div>
                      <div>
                        Disposição:{' '}
                        <strong className="text-sky-300">
                          {dealTarget.willingness === 'high'
                            ? 'Quer sair'
                            : dealTarget.willingness === 'low'
                            ? 'Resistente'
                            : 'Aberta'}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Envie um olheiro para descobrir o potencial máximo, papel desejado e ganhar margem na negociação.
                    </p>
                  )}
                </div>

                {/* Side-by-Side Attribute Comparator vs Current Starter */}
                {(() => {
                  const starter = getStarterComparison(dealTarget);
                  if (!starter) return null;
                  const diff = dealTarget.player.rating - starter.rating;
                  const rows = [
                    ['OVR', dealTarget.player.rating, starter.rating],
                    ['VEL', dealTarget.player.pace, starter.pace],
                    ['FIN', dealTarget.player.shooting, starter.shooting],
                    ['PAS', dealTarget.player.passing, starter.passing],
                    ['DRI', dealTarget.player.dribbling ?? dealTarget.player.passing, starter.dribbling ?? starter.passing],
                    ['DEF', dealTarget.player.defending ?? 55, starter.defending ?? 55],
                  ] as const;
                  return (
                    <div className="rounded-xl bg-[#080e11] border border-white/10 p-3.5 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5">
                          <Scale className="w-3.5 h-3.5 text-emerald-400" />
                          Comparador Lado a Lado ({starter.position})
                        </span>
                        <span className="text-[11px] text-slate-300 font-semibold">
                          vs {starter.name.split(' ').slice(-1)[0]}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        {rows.map(([lbl, targetVal, curVal]) => {
                          const delta = targetVal - curVal;
                          return (
                            <div
                              key={lbl}
                              className="px-2 py-1 rounded bg-white/[0.03] border border-white/5 flex items-center justify-between font-mono-tabular"
                            >
                              <span className="text-slate-400 font-bold">{lbl}</span>
                              <span className="text-white font-bold">
                                {targetVal}
                                <span
                                  className={`ml-1 text-[10px] ${
                                    delta > 0
                                      ? 'text-emerald-400'
                                      : delta < 0
                                      ? 'text-rose-400'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  ({delta > 0 ? `+${delta}` : delta})
                                </span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {diff > 0
                          ? `Upgrade imediato de +${diff} pontos de OVR sobre ${starter.name}.`
                          : diff === 0
                          ? `Mesmo nível de ${starter.name} — disputa forte por posição.`
                          : `${Math.abs(diff)} pts abaixo do titular atual — ideal para rotação.`}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Interactive 2-Stage Deal Room */}
              <div className="lg:col-span-7 space-y-4">
                {/* Deal Type Switcher */}
                {!isFreeAgentDeal && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {(
                      [
                        ['buy', 'Compra'],
                        ['loan', 'Empréstimo'],
                        ['clause', 'Pagar Multa'],
                        ['precontract', 'Pré-Contrato'],
                      ] as const
                    ).map(([mode, label]) => {
                      const disabledMode =
                        (clubAccepted && dealMode !== mode) ||
                        (mode === 'precontract' && dealTarget.contractYears > 1) ||
                        (areRivalClubs(career.clubId, dealTarget.fromClubId) && mode !== 'clause');
                      return (
                        <button
                          key={mode}
                          type="button"
                          disabled={disabledMode}
                          onClick={() => {
                            setDealMode(mode);
                            setClubFeedback(null);
                          }}
                          className={`py-2 rounded-lg font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                            dealMode === mode
                              ? mode === 'loan'
                                ? 'bg-sky-500 text-slate-950'
                                : mode === 'clause'
                                ? 'bg-amber-400 text-slate-950'
                                : mode === 'precontract'
                                ? 'bg-violet-400 text-slate-950'
                                : 'bg-emerald-500 text-slate-950'
                              : 'bg-[#080e11] border border-white/10 text-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* STAGE 1: CLUB AGREEMENT */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    clubAccepted
                      ? 'bg-emerald-500/[0.08] border-emerald-500/40'
                      : 'bg-[#080e11] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      {clubAccepted ? <CheckCircle2 className="w-4 h-4" /> : <span>1.</span>}
                      Etapa 1 — Acordo com o {CLUBS_BY_ID[dealTarget.fromClubId]?.shortName}
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      Caixa: <strong className="text-white">R$ {career.budgetMillions.toFixed(1)}M</strong>
                    </span>
                  </div>

                  {dealMode === 'buy' && !clubAccepted && (
                    <div className="space-y-3 text-xs">
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-slate-300">Valor em Dinheiro</span>
                          <span className="font-mono-tabular font-bold text-emerald-400">
                            R$ {offerFee.toFixed(1)}M (Ref.: R$ {dealTarget.fee.toFixed(1)}M)
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={Math.max(5, Math.round(dealTarget.releaseClause * 10) / 10)}
                          step={0.5}
                          value={offerFee}
                          onChange={(e) => setOfferFee(Number(e.target.value))}
                          className="w-full accent-emerald-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] text-slate-400 uppercase mb-1">
                            Incluir Jogador na Troca (Opcional)
                          </label>
                          <select
                            value={swapPlayerId}
                            onChange={(e) => setSwapPlayerId(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                          >
                            <option value="">Sem jogador envolvido</option>
                            {swappableSquadPlayers.map((p) => {
                              const pid = p.id ?? `${career.clubId}-p-${p.number}`;
                              const mv = Math.round((p.marketValue ?? Math.max(1, (p.rating - 56) * 0.8)) * 0.85 * 10) / 10;
                              return (
                                <option key={pid} value={pid}>
                                  {p.name} ({p.position} · OVR {p.rating} · Abate R$ {mv.toFixed(1)}M)
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-400 uppercase mb-1">
                            % de Revenda Futura ao Clube
                          </label>
                          <div className="grid grid-cols-4 gap-1">
                            {[0, 10, 15, 20].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setSellOnPct(pct)}
                                className={`py-2 rounded-lg font-mono-tabular font-bold text-[11px] cursor-pointer ${
                                  sellOnPct === pct
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-[#0d1519] border border-white/10 text-slate-300'
                                }`}
                              >
                                {pct}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exClubClause}
                            onChange={(e) => setExClubClause(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          Cláusula contra ex-clube
                        </label>
                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={buybackClause}
                            onChange={(e) => setBuybackClause(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          Cláusula de recompra (+45%)
                        </label>
                      </div>
                    </div>
                  )}

                  {dealMode === 'precontract' && !clubAccepted && (
                    <p className="text-xs text-slate-300">
                      Vínculo atual termina em <strong>{dealTarget.contractYears} ano</strong>! Assine pré-contrato com taxa de transferência{' '}
                      <strong className="text-emerald-400">R$ 0,0M</strong> para integrar o atleta imediatamente ao elenco.
                    </p>
                  )}

                  {dealMode === 'loan' && !clubAccepted && (
                    <div className="space-y-2.5 text-xs text-slate-300">
                      <p>
                        Taxa fixa de empréstimo de 1 temporada:{' '}
                        <strong className="text-sky-300">
                          R$ {(dealTarget.loanFee ?? dealTarget.fee * 0.22).toFixed(1)}M
                        </strong>{' '}
                        (divisão salarial: seu clube paga 70%, origem mantém 30%).
                      </p>
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-[11px] text-slate-400">Opção de Compra ao fim do vínculo</span>
                          <span className="font-mono-tabular font-bold text-emerald-400">
                            R$ {loanBuyOption.toFixed(1)}M
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(1, Math.round(dealTarget.fee * 0.7 * 10) / 10)}
                          max={Math.max(3, Math.round(dealTarget.fee * 1.6 * 10) / 10)}
                          step={0.5}
                          value={loanBuyOption}
                          onChange={(e) => setLoanBuyOption(Number(e.target.value))}
                          className="w-full accent-sky-400"
                        />
                      </div>
                    </div>
                  )}

                  {dealMode === 'clause' && !clubAccepted && (
                    <p className="text-xs text-slate-300">
                      Ative a multa rescisória integral de{' '}
                      <strong className="text-amber-300">R$ {dealTarget.releaseClause.toFixed(1)}M</strong> para
                      liberar o atleta imediatamente sem depender da diretoria rival.
                    </p>
                  )}

                  {clubFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        clubFeedback.status === 'accepted'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : clubFeedback.status === 'counter'
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                          : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                      }`}
                    >
                      <span className="flex-1">{clubFeedback.message}</span>
                      {clubFeedback.status === 'counter' &&
                        clubFeedback.counterFee !== undefined &&
                        !clubAccepted &&
                        patience > 0 && (
                          <button
                            type="button"
                            onClick={() => setOfferFee(clubFeedback.counterFee!)}
                            className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
                          >
                            Ajustar para R$ {clubFeedback.counterFee.toFixed(1)}M
                          </button>
                        )}
                    </div>
                  )}

                  {!clubAccepted && (
                    <button
                      type="button"
                      disabled={patience <= 0}
                      onClick={handleProposeToClub}
                      className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Enviar Proposta ao Clube Vendedor
                    </button>
                  )}
                </div>

                {/* STAGE 2: PLAYER / AGENT CONTRACT */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    agentAccepted
                      ? 'bg-emerald-500/[0.08] border-emerald-500/40'
                      : 'bg-[#080e11] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      {agentAccepted ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <span>2.</span>}
                      Etapa 2 — Contrato com {dealTarget.player.name.split(' ')[0]} &amp; Empresário
                    </div>
                    {!clubAccepted && (
                      <span className="text-[10px] text-slate-400">Feche o clube primeiro ou negocie em paralelo</span>
                    )}
                  </div>

                  {!agentAccepted && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-300">Salário Mensal</span>
                            <span className="font-mono-tabular font-bold text-amber-300">
                              R$ {offerWage} mil/mês
                            </span>
                          </div>
                          <input
                            type="range"
                            min={Math.max(15, Math.round(dealTarget.wage * 0.65))}
                            max={Math.round(dealTarget.wage * 1.65)}
                            step={5}
                            value={offerWage}
                            onChange={(e) => setOfferWage(Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-300">Luvas de Assinatura</span>
                            <span className="font-mono-tabular font-bold text-sky-300">
                              R$ {signingBonus.toFixed(1)}M
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(2, Math.round(dealTarget.fee * 0.35 * 10) / 10)}
                            step={0.2}
                            value={signingBonus}
                            onChange={(e) => setSigningBonus(Number(e.target.value))}
                            className="w-full accent-sky-400"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="block text-[10px] text-slate-400 uppercase mb-1">
                            Papel Prometido no Elenco
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['Titular Absoluto', 'Rodízio', 'Promessa'] as const).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setOfferRole(r)}
                                className={`py-1.5 px-1 rounded font-bold text-[10px] cursor-pointer truncate ${
                                  offerRole === r
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-[#0d1519] border border-white/10 text-slate-300'
                                }`}
                              >
                                {r === 'Titular Absoluto' ? 'Titular' : r}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-slate-400 uppercase mb-1">
                            Duração do Vínculo
                          </span>
                          <div className="grid grid-cols-5 gap-1">
                            {[1, 2, 3, 4, 5].map((y) => (
                              <button
                                key={y}
                                type="button"
                                disabled={dealMode === 'loan' && y > 1}
                                onClick={() => setOfferYears(y)}
                                className={`py-1.5 rounded font-mono-tabular font-bold text-[11px] cursor-pointer disabled:opacity-40 ${
                                  (dealMode === 'loan' ? 1 : offerYears) === y
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-[#0d1519] border border-white/10 text-slate-300'
                                }`}
                              >
                                {y}a
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={goalBonusClause}
                            onChange={(e) => setGoalBonusClause(e.target.checked)}
                            className="accent-amber-400"
                          />
                          Bônus por gols (+R$ 0,4M / 10 gols)
                        </label>
                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={titleBonusClause}
                            onChange={(e) => setTitleBonusClause(e.target.checked)}
                            className="accent-amber-400"
                          />
                          Bônus por título (+R$ 0,6M)
                        </label>
                      </div>
                      <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded bg-white/[0.03] border border-white/10">
                        <span className="text-slate-400">Folha Mensal Projetada</span>
                        <span
                          className={`font-mono-tabular font-bold ${
                            currentMonthlyWage + (dealMode === 'loan' ? offerWage * 0.7 : offerWage) / 1000 > wageCapMillions
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          R$ {(currentMonthlyWage + (dealMode === 'loan' ? offerWage * 0.7 : offerWage) / 1000).toFixed(2)}M / teto R$ {wageCapMillions.toFixed(2)}M
                        </span>
                      </div>
                    </div>
                  )}

                  {agentFeedback && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        agentFeedback.status === 'accepted'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : agentFeedback.status === 'counter'
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                          : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                      }`}
                    >
                      <span className="flex-1">{agentFeedback.message}</span>
                      {agentFeedback.status === 'counter' &&
                        agentFeedback.counterWage !== undefined &&
                        !agentAccepted &&
                        patience > 0 && (
                          <button
                            type="button"
                            onClick={() => setOfferWage(agentFeedback.counterWage!)}
                            className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
                          >
                            Aceitar R$ {agentFeedback.counterWage}k
                          </button>
                        )}
                    </div>
                  )}

                  {!agentAccepted && (
                    <button
                      type="button"
                      disabled={patience <= 0}
                      onClick={handleProposeToAgent}
                      className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Propor Termos Salariais ao Empresário
                    </button>
                  )}
                </div>

                {/* Finalize Official Signing */}
                <button
                  type="button"
                  disabled={!clubAccepted || !agentAccepted}
                  onClick={handleFinalizeDeal}
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/5 disabled:text-slate-500 text-slate-950 font-extrabold text-sm cursor-pointer flex items-center justify-center gap-2 transition-colors"
                >
                  <UserCheck className="w-4 h-4" />
                  {clubAccepted && agentAccepted
                    ? `Assinar Contrato Oficial · Total R$ ${(
                        (isFreeAgentDeal || dealMode === 'precontract'
                          ? 0
                          : dealMode === 'loan'
                          ? dealTarget.loanFee ?? dealTarget.fee * 0.22
                          : dealMode === 'clause'
                          ? dealTarget.releaseClause
                          : offerFee) + signingBonus
                      ).toFixed(1)}M`
                    : 'Feche o Acordo com o Clube e o Empresário para Assinar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Market Overview & Sub-Navigation */}
      <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              Mercado da Bola &amp; Central de Olheiros
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Pesquise talentos nos {CLUBS.length} clubes do Brasil, envie olheiros e negocie contratos completos com clubes e empresários.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`px-3.5 py-2 rounded-lg border text-xs ${
                !transferWindowOpen
                  ? 'bg-rose-500/12 border-rose-500/35 text-rose-200'
                  : transferWindowRoundsLeft <= 2
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                  : 'bg-[#080e11] border-emerald-500/30 text-emerald-300'
              }`}
            >
              <div className="text-[10px] text-slate-400 uppercase">Janela de Transferências</div>
              <div className="font-mono-tabular font-extrabold text-sm flex items-center gap-1.5">
                {!transferWindowOpen ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                    Fechada
                  </>
                ) : transferWindowRoundsLeft <= 2 ? (
                  <>
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    DIA D · {transferWindowRoundsLeft} rod. restante(s)!
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    Aberta · {transferWindowRoundsLeft} rodadas
                  </>
                )}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#080e11] border border-white/10 text-xs">
              <div className="text-[10px] text-slate-400 uppercase">Orçamento</div>
              <div className="font-mono-tabular font-extrabold text-emerald-400 text-sm">
                R$ {career.budgetMillions.toFixed(1)}M
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#080e11] border border-sky-400/25 text-xs">
              <div className="text-[10px] text-slate-400 uppercase">Pontos de Olheiro</div>
              <div className="font-mono-tabular font-extrabold text-sky-300 text-sm flex items-center gap-1">
                <Binoculars className="w-3.5 h-3.5" />
                {scoutingPoints} disp.
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
          {(
            [
              ['scout', Binoculars, 'Rede de Olheiros'],
              ['featured', Sparkles, `Vitrine (${career.transferMarket.length})`],
              ['livres', UserPlus, `Livres (${freeAgentsList.length})`],
              ['shortlist', Bookmark, `Observados (${shortlistedTargets.length})`],
              ['sell', ArrowLeftRight, `Vendas & Propostas (${incomingOffers.length})`],
              ['historico', History, `Histórico (${(career.transferHistory ?? []).length})`],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#080e11] border border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs text-emerald-200">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Incoming Bids Quick Banner (visible on non-sell tabs if offers exist) */}
      {incomingOffers.length > 0 && subTab !== 'sell' && (
        <div className="bg-[#0d1519] border border-amber-400/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Handshake className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Você tem <strong>{incomingOffers.length}</strong> proposta(s) oficial(is) por jogadores do seu elenco!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('sell')}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Analisar Propostas →
          </button>
        </div>
      )}

      {/* SUBTAB 1: BRAZIL-WIDE SCOUT NETWORK */}
      {subTab === 'scout' && (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={scoutFilters.query}
                onChange={(e) => setScoutFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder="Nome do atleta, clube ou UF..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
              />
            </div>

            <select
              value={scoutFilters.division}
              onChange={(e) =>
                setScoutFilters((f) => ({
                  ...f,
                  division: e.target.value as ScoutSearchFilters['division'],
                  clubId: 'ALL',
                }))
              }
              className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
            >
              <option value="Todos">Todas as Ligas &amp; Divisões</option>
              <option value="internacional">Clubes do Mundo (Europa/Américas/Ásia/África)</option>
              <option value="A">Brasileirão Série A</option>
              <option value="B">Brasileirão Série B</option>
              <option value="C">Brasileirão Série C</option>
              <option value="D">Brasileirão Série D</option>
              <option value="sem_divisao">Clubes Sem Divisão</option>
            </select>

            <select
              value={scoutFilters.clubId}
              onChange={(e) => setScoutFilters((f) => ({ ...f, clubId: e.target.value }))}
              className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
            >
              <option value="ALL">Todos os Clubes ({clubsForDropdown.length})</option>
              {clubsForDropdown.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.countryName ?? c.state} · {formatDivLabel(c)})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={scoutFilters.position}
                onChange={(e) =>
                  setScoutFilters((f) => ({
                    ...f,
                    position: e.target.value as 'ALL' | PlayerPosition,
                  }))
                }
                className="px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
              >
                <option value="ALL">Posição: Todas</option>
                {POSITIONS.filter((p) => p !== 'ALL').map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                value={scoutFilters.ageGroup}
                onChange={(e) =>
                  setScoutFilters((f) => ({
                    ...f,
                    ageGroup: e.target.value as ScoutSearchFilters['ageGroup'],
                  }))
                }
                className="px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
              >
                <option value="ALL">Idade: Todas</option>
                <option value="u21">Sub-21 (Promessas)</option>
                <option value="prime">22–27 anos (Auge)</option>
                <option value="vet">28+ anos (Experientes)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-3 py-2.5 rounded-lg bg-[#080e11] border border-white/8 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-slate-400">OVR Mínimo:</span>
              <input
                type="range"
                min={58}
                max={84}
                value={scoutFilters.minOvr}
                onChange={(e) => setScoutFilters((f) => ({ ...f, minOvr: Number(e.target.value) }))}
                className="w-32 accent-emerald-500"
              />
              <span className="font-mono-tabular font-bold text-amber-400">{scoutFilters.minOvr}+</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 mr-1">Ordenar por atributo:</span>
              {(
                [
                  ['rating', 'OVR'],
                  ['pace', 'Velocidade'],
                  ['shooting', 'Finalização'],
                  ['passing', 'Passe'],
                  ['dribbling', 'Drible'],
                  ['defending', 'Defesa'],
                ] as const
              ).map(([attr, label]) => (
                <button
                  key={attr}
                  type="button"
                  onClick={() => setScoutFilters((f) => ({ ...f, focusAttr: attr }))}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    scoutFilters.focusAttr === attr
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {scoutResults.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Nenhum jogador encontrado com os filtros atuais. Reduza o OVR mínimo ou amplie a divisão.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {scoutResults.map((t) => renderTargetCard(t))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: FEATURED MARKET */}
      {subTab === 'featured' && (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-xl text-white">Jogadores Disponíveis na Vitrine</h3>
              <p className="text-xs text-slate-400">
                Seleção rotativa de atletas colocados no mercado por clubes de todo o Brasil.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={featuredQuery}
                onChange={(e) => setFeaturedQuery(e.target.value)}
                placeholder="Filtrar atleta ou clube..."
                className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/10 text-xs text-white"
              />
              <select
                value={featuredPos}
                onChange={(e) => setFeaturedPos(e.target.value as 'ALL' | PlayerPosition)}
                className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/10 text-xs text-white"
              >
                <option value="ALL">Todas Posições</option>
                {POSITIONS.filter((p) => p !== 'ALL').map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  onUpdateCareer({
                    ...career,
                    transferMarket: generateTransferMarket(career.clubId, career.strategy, scoutedKeys),
                  })
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Atualizar Vitrine
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredFeatured.map((t) => renderTargetCard(t))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: SHORTLIST */}
      {subTab === 'shortlist' && (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-xl text-white">Lista de Observação (Shortlist)</h3>
              <p className="text-xs text-slate-400">
                Atletas marcados como alvo prioritário pela comissão técnica.
              </p>
            </div>
          </div>

          {shortlistedTargets.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Eye className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-xs text-slate-400">
                Sua lista de observação está vazia. Use o ícone de marcador nos jogadores da Rede de Olheiros.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('scout')}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Explorar Rede de Olheiros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {shortlistedTargets.map((t) => renderTargetCard(t))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: SELL & INCOMING OFFERS */}
      {subTab === 'sell' && (
        <div className="space-y-6">
          <div className="bg-[#0d1519] border border-amber-400/30 rounded-xl p-5">
            <h3 className="font-display font-bold text-xl text-amber-300 mb-3 flex items-center gap-2">
              <Handshake className="w-5 h-5" />
              Propostas Recebidas pelo Seu Elenco ({incomingOffers.length})
            </h3>
            {incomingOffers.length === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhuma proposta na mesa no momento. Você pode ofertar atletas abaixo para atrair interessados.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {incomingOffers.map((off) => {
                  const buyer = CLUBS_BY_ID[off.fromClubId];
                  return (
                    <div
                      key={off.id}
                      className="p-3.5 rounded-lg bg-[#080e11] border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {buyer && <ClubCrest club={buyer} size={28} />}
                          <div>
                            <div className="text-xs font-bold text-white">{off.playerName}</div>
                            <div className="text-[11px] text-slate-400">
                              {off.isLoanOffer ? 'Empréstimo' : 'Compra Definitiva'} · {buyer?.shortName}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold text-sm text-emerald-400">
                          R$ {off.offerFeeMillions.toFixed(1)}M
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={career.squad.length <= 11}
                          onClick={() => handleRespondIncomingOffer(off.id, true)}
                          className="flex-1 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCounterIncomingOffer(off.id)}
                          className="px-2.5 py-1.5 rounded bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/40 text-amber-300 font-bold text-xs cursor-pointer"
                          title="Pedir +18% na negociação"
                        >
                          +18%
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondIncomingOffer(off.id, false)}
                          className="flex-1 py-1.5 rounded bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs cursor-pointer"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-400" />
                  Colocar Atletas do Elenco no Mercado
                </h3>
                <p className="text-xs text-slate-400">
                  Mínimo de 11 jogadores no elenco para jogos oficiais. Atual: {career.squad.length} atletas.
                </p>
              </div>
              {career.squad.length <= 11 && (
                <div className="flex items-center gap-1.5 text-xs text-amber-300">
                  <ShieldAlert className="w-4 h-4" />
                  Elenco no limite mínimo
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {career.squad.map((p, idx) => {
                const mv = p.marketValue ?? Math.max(1.2, (p.rating - 56) * 0.95);
                const cannotSell = career.squad.length <= 11 || Boolean(p.isCustomPlayer);
                return (
                  <div
                    key={`${p.id ?? p.number}-${idx}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-tabular font-bold text-amber-400 w-7 shrink-0">
                        {p.rating}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          #{p.number} {p.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.position} · {p.age ?? 24}a · Valor R$ {mv.toFixed(1)}M
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={cannotSell}
                        onClick={() => handleListPlayerForOffers(p, false)}
                        className="px-2.5 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                      >
                        Buscar Compra
                      </button>
                      <button
                        type="button"
                        disabled={cannotSell}
                        onClick={() => handleListPlayerForOffers(p, true)}
                        className="px-2.5 py-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 font-bold text-[11px] cursor-pointer disabled:opacity-35"
                      >
                        Emprestar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* SUBTAB: FREE AGENTS (PASSE LIVRE) */}
      {subTab === 'livres' && (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-xl text-white">Jogadores Sem Clube (Passe Livre)</h3>
              <p className="text-xs text-slate-400">
                Contratações sem taxa de transferência (R$ 0,0M) disponíveis mesmo fora da janela regular.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-emerald-400 font-bold">
              Teto Salarial: R$ {currentMonthlyWage.toFixed(2)}M / R$ {wageCapMillions.toFixed(2)}M
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {freeAgentsList.map((fa) => (
              <div
                key={fa.id}
                className="p-4 rounded-xl bg-[#080e11] border border-emerald-500/25 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{fa.player.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {fa.player.position} · {fa.player.age}a · Sem Clube
                    </div>
                  </div>
                  <span className="font-mono-tabular font-extrabold text-lg text-amber-400">
                    {fa.player.rating}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-300 bg-white/[0.03] px-2.5 py-1.5 rounded border border-white/5 font-mono-tabular">
                  <span>VEL {fa.player.pace} · FIN {fa.player.shooting} · PAS {fa.player.passing}</span>
                  <span className="text-emerald-400 font-bold">Passe R$ 0M</span>
                </div>
                <button
                  type="button"
                  onClick={() => openNegotiationRoom(fa, true)}
                  className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Oferecer Contrato (R$ {fa.wage}k/mês)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB: TRANSFER HISTORY LEDGER */}
      {subTab === 'historico' && (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-xl text-white">Histórico de Movimentações</h3>
              <p className="text-xs text-slate-400">
                Registro oficial de todas as contratações, empréstimos, pré-contratos e vendas realizadas na carreira.
              </p>
            </div>
          </div>

          {(career.transferHistory ?? []).length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Nenhuma transferência concluída ainda nesta carreira.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] text-slate-400 uppercase border-b border-white/10">
                  <tr>
                    <th className="py-2 px-2">Temp.</th>
                    <th className="py-2 px-2">Tipo</th>
                    <th className="py-2 px-2">Atleta</th>
                    <th className="py-2 px-2">Clube</th>
                    <th className="py-2 px-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {(career.transferHistory ?? []).map((item) => {
                    const isOutgoing = item.type === 'venda' || (item.notes?.includes('Saída') ?? false);
                    return (
                      <tr key={item.id} className="border-b border-white/5 text-slate-200">
                        <td className="py-2 px-2 font-mono-tabular text-slate-400">
                          {item.seasonYear}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`font-bold ${
                              isOutgoing ? 'text-amber-300' : 'text-emerald-400'
                            }`}
                          >
                            {isOutgoing ? 'Saída' : 'Entrada'} ({item.type})
                          </span>
                        </td>
                        <td className="py-2 px-2 font-semibold text-white">
                          {item.playerName}
                          {item.notes ? <span className="text-slate-400 font-normal"> · {item.notes}</span> : null}
                        </td>
                        <td className="py-2 px-2 text-slate-300">{item.clubShort}</td>
                        <td className="py-2 px-2 text-right font-mono-tabular font-bold">
                          {isOutgoing
                            ? `+R$ ${item.amountMillions.toFixed(1)}M`
                            : `-R$ ${item.amountMillions.toFixed(1)}M`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

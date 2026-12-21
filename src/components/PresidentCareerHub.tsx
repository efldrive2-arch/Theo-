import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Handshake,
  History,
  Landmark,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import {
  advancePresidentMonth,
  applyPresidentDecision,
  computeMonthlyFinance,
  createInitialPresidentCareer,
  getInfraUpgradeCost,
  MONTH_LABELS_PT,
  pickRandomRivalForPresident,
  PRESIDENT_COACH_POOL,
  PRESIDENT_GOVERNANCE_OPTIONS,
  PRESIDENT_SPONSOR_OFFERS,
  upgradePresidentInfra,
  upsertCurrentApprovalPoint,
} from '../data/presidentCareerUtils';
import { audioSynth } from '../engine/audioSynth';
import {
  Club,
  PresidentCareerState,
  PresidentGovernanceStyle,
  PresidentInfrastructure,
  PresidentTicketPolicy,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { BoardMeetingPanel } from './BoardMeetingPanel';
import { PresidentApprovalChart } from './PresidentApprovalChart';

interface PresidentCareerHubProps {
  presidentCareer: PresidentCareerState | null;
  onUpdatePresidentCareer: (state: PresidentCareerState | null) => void;
  onPlayClubMatch3D: (club: Club, rivalClub: Club) => void;
  onBack: () => void;
}

type PresTab = 'overview' | 'board' | 'finance' | 'coach' | 'infra' | 'history';

const INFRA_META: Array<{
  key: keyof PresidentInfrastructure;
  title: string;
  desc: string;
  benefit: string;
}> = [
  {
    key: 'stadium',
    title: 'Estádio & Bilheteria',
    desc: 'Camarotes, arquibancadas confortáveis e acessos modernos.',
    benefit: '+16% de renda de bilheteria por nível',
  },
  {
    key: 'trainingCenter',
    title: 'CT Profissional',
    desc: 'Fisiologia, academia, campos híbridos e departamento médico.',
    benefit: '+desempenho em campo e menos oscilações',
  },
  {
    key: 'academy',
    title: 'Categorias de Base',
    desc: 'Alojamento, captação nacional e transição para o profissional.',
    benefit: '+R$ 3,8M/ano em vendas de revelações por nível',
  },
  {
    key: 'marketing',
    title: 'Marketing & Sócio-Torcedor',
    desc: 'Loja oficial, CRM digital e ativações de marca.',
    benefit: '+18% em receitas de sócios e patrocínio',
  },
];

export const PresidentCareerHub: React.FC<PresidentCareerHubProps> = ({
  presidentCareer,
  onUpdatePresidentCareer,
  onPlayClubMatch3D,
  onBack,
}) => {
  const [tab, setTab] = useState<PresTab>('overview');

  // Onboarding state
  const playableClubs = useMemo(
    () =>
      CLUBS.filter((c) => !c.isWorldClub && !c.isNationalTeam).sort(
        (a, b) => b.rating.ovr - a.rating.ovr
      ),
    []
  );
  const [clubSearch, setClubSearch] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string>(playableClubs[0]?.id ?? 'flamengo');
  const [presidentName, setPresidentName] = useState('Carlos Eduardo');
  const [govStyle, setGovStyle] = useState<PresidentGovernanceStyle>('equilibrado');

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    return playableClubs
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.state.toLowerCase().includes(q)
      )
      .slice(0, 36);
  }, [playableClubs, clubSearch]);

  // --- ONBOARDING VIEW ---
  if (!presidentCareer) {
    const chosenClub = CLUBS_BY_ID[selectedClubId] ?? playableClubs[0] ?? CLUBS[0];
    return (
      <div className="min-h-screen bg-[#050908] text-slate-100 flex flex-col">
        <header className="px-4 sm:px-6 py-4 border-b border-white/10 bg-[#08100d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Novo Modo Executivo
              </div>
              <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                Carreira de Presidente
              </h1>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: President identity & style */}
          <div className="lg:col-span-5 bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-5 h-fit">
            <div className="flex items-center gap-3">
              <ClubCrest club={chosenClub} size={52} />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Clube Escolhido
                </div>
                <div className="font-display font-extrabold text-2xl text-white">
                  {chosenClub.name}
                </div>
                <div className="text-xs text-slate-400">
                  {chosenClub.stadium} · OVR {chosenClub.rating.ovr} · {chosenClub.state}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Seu Nome como Presidente</label>
              <input
                type="text"
                value={presidentName}
                onChange={(e) => setPresidentName(e.target.value)}
                maxLength={32}
                placeholder="Ex.: Roberto Dinamite"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060b09] border border-white/15 focus:border-amber-400 outline-none text-sm text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">Perfil de Gestão</div>
              {PRESIDENT_GOVERNANCE_OPTIONS.map((g) => {
                const active = govStyle === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGovStyle(g.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400/15 border-amber-400 text-white'
                        : 'bg-[#060b09] border-white/10 hover:border-white/25 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-white">{g.label}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{g.desc}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                audioSynth.playBoardApplause('enthusiastic');
                onUpdatePresidentCareer(
                  createInitialPresidentCareer({
                    presidentName,
                    club: chosenClub,
                    governanceStyle: govStyle,
                  })
                );
              }}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              Assumir Presidência do {chosenClub.shortName}
            </button>
          </div>

          {/* Right: Club selector */}
          <div className="lg:col-span-7 bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-extrabold text-xl text-white">
                Escolha o Clube para Presidir
              </h2>
              <input
                type="text"
                value={clubSearch}
                onChange={(e) => setClubSearch(e.target.value)}
                placeholder="Buscar clube ou UF..."
                className="px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 focus:border-emerald-400 outline-none text-xs text-white w-52"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredClubs.map((club) => {
                const active = selectedClubId === club.id;
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setSelectedClubId(club.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#060b09] border-white/10 hover:border-white/25 text-slate-200'
                    }`}
                  >
                    <ClubCrest club={club} size={32} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{club.shortName}</div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {club.state} · OVR {club.rating.ovr}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- ACTIVE PRESIDENT CAREER DASHBOARD ---
  const club = CLUBS_BY_ID[presidentCareer.clubId] ?? CLUBS[0];
  const monthlyFinance = computeMonthlyFinance(presidentCareer, club);
  const monthLabel = MONTH_LABELS_PT[presidentCareer.monthIndex];

  const handleAdvanceMonth = () => {
    if (presidentCareer.impeached) return;
    const next = advancePresidentMonth(presidentCareer);
    audioSynth.playMicPowerOn();
    onUpdatePresidentCareer(next);
  };

  const handlePayDebt = (amountM: number) => {
    const pay = Math.min(amountM, presidentCareer.debtM, presidentCareer.clubCashM);
    if (pay <= 0) return;
    audioSynth.playBoardApplause('polite');
    onUpdatePresidentCareer(
      upsertCurrentApprovalPoint(
        {
          ...presidentCareer,
          clubCashM: Math.round((presidentCareer.clubCashM - pay) * 10) / 10,
          debtM: Math.round((presidentCareer.debtM - pay) * 10) / 10,
          boardApproval: Math.min(100, presidentCareer.boardApproval + 5),
          logs: [
            {
              id: `debt-${Date.now()}`,
              monthLabel: `${monthLabel}/${presidentCareer.seasonYear}`,
              text: `Dívida amortizada em R$ ${pay.toFixed(1)}M. Conselho aprovou a responsabilidade fiscal.`,
              tone: 'positive' as const,
            },
            ...presidentCareer.logs,
          ].slice(0, 20),
        },
        `Dívida amortizada (-R$ ${pay.toFixed(1)}M)`
      )
    );
  };

  const handleInvestReinforcement = () => {
    const cost = 12;
    const earmarked = presidentCareer.transferBudgetM ?? 0;
    const totalAvailable = earmarked + presidentCareer.clubCashM;
    if (totalAvailable < cost || presidentCareer.squadOvr >= 92) return;
    const fromBudget = Math.min(earmarked, cost);
    const fromCash = Math.round((cost - fromBudget) * 10) / 10;
    audioSynth.playBoardApplause('enthusiastic');
    onUpdatePresidentCareer(
      upsertCurrentApprovalPoint(
        {
          ...presidentCareer,
          transferBudgetM: Math.round((earmarked - fromBudget) * 10) / 10,
          clubCashM: Math.round((presidentCareer.clubCashM - fromCash) * 10) / 10,
          squadOvr: Math.min(92, presidentCareer.squadOvr + 1),
          fanApproval: Math.min(100, presidentCareer.fanApproval + 6),
          reputation: Math.min(100, presidentCareer.reputation + 2),
          logs: [
            {
              id: `buy-${Date.now()}`,
              monthLabel: `${monthLabel}/${presidentCareer.seasonYear}`,
              text: `Reforço de peso contratado (${
                fromBudget > 0 ? `R$ ${fromBudget.toFixed(1)}M da verba` : ''
              }${fromBudget > 0 && fromCash > 0 ? ' + ' : ''}${
                fromCash > 0 ? `R$ ${fromCash.toFixed(1)}M do caixa` : ''
              })! Elenco subiu para OVR ${presidentCareer.squadOvr + 1}.`,
              tone: 'positive' as const,
            },
            ...presidentCareer.logs,
          ].slice(0, 20),
        },
        `Contratação de reforço (OVR ${presidentCareer.squadOvr + 1})`
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#050908] text-slate-100 flex flex-col">
      {/* Top Executive Header */}
      <header className="px-4 sm:px-6 py-4 border-b border-white/10 bg-[#08100d]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Menu
            </button>
            <ClubCrest club={club} size={42} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                <span className="flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  Presidência · {presidentCareer.presidentName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300 font-mono-tabular">
                  {monthLabel}/{presidentCareer.seasonYear}
                </span>
              </div>
              <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white truncate">
                {club.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                audioSynth.playMicPowerOn();
                setTab('board');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              Conselho
            </button>
            <button
              type="button"
              onClick={() => onPlayClubMatch3D(club, pickRandomRivalForPresident(club))}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/15 text-xs font-bold text-emerald-300 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Jogar em 3D
            </button>
            <button
              type="button"
              disabled={presidentCareer.impeached}
              onClick={handleAdvanceMonth}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              Avançar Mês
            </button>
            <button
              type="button"
              onClick={() => onUpdatePresidentCareer(null)}
              title="Encerrar e escolher outro clube"
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs font-semibold text-slate-300 hover:text-rose-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* KPI Bar */}
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 text-xs">
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Wallet className="w-3 h-3 text-emerald-400" />
              Caixa
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-emerald-300">
              R$ {presidentCareer.clubCashM.toFixed(1)}M
            </div>
          </div>
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-400" />
              Dívida
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-rose-300">
              R$ {presidentCareer.debtM.toFixed(1)}M
            </div>
          </div>
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3 text-sky-400" />
              Torcida
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-sky-300">
              {presidentCareer.fanApproval}%
            </div>
          </div>
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-amber-400" />
              Conselho
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-amber-300">
              {presidentCareer.boardApproval}%
            </div>
          </div>
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Flame className="w-3 h-3 text-orange-400" />
              Força Elenco
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-white">
              OVR {presidentCareer.squadOvr}
            </div>
          </div>
          <div className="bg-[#060b09] border border-white/10 rounded-lg px-3 py-2">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-300" />
              Taças / Ano
            </div>
            <div className="font-mono-tabular font-extrabold text-sm text-white">
              {presidentCareer.trophiesCount} · {presidentCareer.seasonPoints} pts
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-1.5 mt-4">
          {(
            [
              ['overview', 'Visão Geral', Crown],
              ['board', 'Conselho & Diretores', Landmark],
              ['finance', 'Finanças & Patrocínio', Coins],
              ['coach', 'Técnico & Elenco', UserCheck],
              ['infra', 'Infraestrutura', Building2],
              ['history', 'Histórico', History],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {presidentCareer.impeached && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/50 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase text-rose-300">Apoio Esgotado</div>
              <h2 className="font-display font-extrabold text-2xl text-white">
                Mandato Encerrado pelo Conselho
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                O apoio do conselho caiu abaixo de 10%. Inicie uma nova presidência para reescrever a história!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdatePresidentCareer(null)}
              className="px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Começar Novo Mandato
            </button>
          </div>
        )}

        {/* TAB 1: VISÃO GERAL */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
              {/* Executive Dilemma Event Card */}
              {presidentCareer.pendingEvent ? (
                <div className="rounded-2xl bg-[#0a1410] border border-amber-400/55 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Decisão Executiva Urgente · {presidentCareer.pendingEvent.category}
                    </span>
                  </div>
                  <div>
                    <h2 className="font-display font-extrabold text-2xl text-white">
                      {presidentCareer.pendingEvent.title}
                    </h2>
                    <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                      {presidentCareer.pendingEvent.prompt}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {presidentCareer.pendingEvent.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          audioSynth.playBoardApplause(
                            opt.fanDelta + opt.boardDelta >= 4 ? 'enthusiastic' : 'polite'
                          );
                          onUpdatePresidentCareer(applyPresidentDecision(presidentCareer, opt));
                        }}
                        className="text-left p-4 rounded-xl bg-[#060b09] hover:bg-[#101c17] border border-white/12 hover:border-amber-400/60 transition-colors cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white">{opt.label}</span>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
                            {opt.cashDeltaM !== 0 && (
                              <span
                                className={
                                  opt.cashDeltaM > 0 ? 'text-emerald-300' : 'text-rose-300'
                                }
                              >
                                {opt.cashDeltaM > 0 ? '+' : ''}R$ {opt.cashDeltaM}M
                              </span>
                            )}
                            {opt.fanDelta !== 0 && (
                              <span className={opt.fanDelta > 0 ? 'text-sky-300' : 'text-rose-300'}>
                                Torcida {opt.fanDelta > 0 ? '+' : ''}
                                {opt.fanDelta}%
                              </span>
                            )}
                            {opt.boardDelta !== 0 && (
                              <span
                                className={opt.boardDelta > 0 ? 'text-amber-300' : 'text-rose-300'}
                              >
                                Conselho {opt.boardDelta > 0 ? '+' : ''}
                                {opt.boardDelta}%
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{opt.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#0a1410] border border-white/10 p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      Temporada {presidentCareer.seasonYear} · Mês {presidentCareer.monthIndex + 1}/12
                    </div>
                    <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                      Campanha: {presidentCareer.seasonWins}V · {presidentCareer.seasonDraws}E ·{' '}
                      {presidentCareer.seasonLosses}D ({presidentCareer.seasonPoints} pts)
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Projeção mensal líquida:{' '}
                      <strong
                        className={
                          monthlyFinance.netM >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }
                      >
                        {monthlyFinance.netM >= 0 ? '+' : ''}R$ {monthlyFinance.netM.toFixed(1)}M/mês
                      </strong>{' '}
                      · {presidentCareer.membersCount.toLocaleString('pt-BR')} sócios-torcedores
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={presidentCareer.impeached}
                    onClick={handleAdvanceMonth}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    <TrendingUp className="w-4 h-4" />
                    Simular Próximo Mês
                  </button>
                </div>
              )}

              {/* Quick Executive Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={
                    (presidentCareer.transferBudgetM ?? 0) + presidentCareer.clubCashM < 12 ||
                    presidentCareer.squadOvr >= 92
                  }
                  onClick={handleInvestReinforcement}
                  className="p-4 rounded-xl bg-[#0a1410] hover:bg-[#102019] disabled:opacity-45 border border-white/10 text-left cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-amber-300">Contratar Reforço</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    -R$ 12M (Verba: R$ {(presidentCareer.transferBudgetM ?? 0).toFixed(0)}M) · +1 OVR
                  </div>
                </button>
                <button
                  type="button"
                  disabled={presidentCareer.clubCashM <= 0 || presidentCareer.debtM <= 0}
                  onClick={() => handlePayDebt(10)}
                  className="p-4 rounded-xl bg-[#0a1410] hover:bg-[#102019] disabled:opacity-45 border border-white/10 text-left cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-emerald-300">Abater Dívida</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Até -R$ 10M · +5% Conselho
                  </div>
                </button>
                <button
                  type="button"
                  disabled={presidentCareer.clubCashM < 3}
                  onClick={() => {
                    onUpdatePresidentCareer(
                      upsertCurrentApprovalPoint(
                        {
                          ...presidentCareer,
                          clubCashM: Math.round((presidentCareer.clubCashM - 3) * 10) / 10,
                          fanApproval: Math.min(100, presidentCareer.fanApproval + 7),
                          membersCount: presidentCareer.membersCount + 1200,
                          logs: [
                            {
                              id: `fan-${Date.now()}`,
                              monthLabel: `${monthLabel}/${presidentCareer.seasonYear}`,
                              text: 'Festa da torcida e campanha de sócios (-R$ 3M): +1.200 sócios e +7% aprovação!',
                              tone: 'positive' as const,
                            },
                            ...presidentCareer.logs,
                          ].slice(0, 20),
                        },
                        'Campanha de sócios (+1.200)'
                      )
                    );
                  }}
                  className="p-4 rounded-xl bg-[#0a1410] hover:bg-[#102019] disabled:opacity-45 border border-white/10 text-left cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-sky-300">Campanha de Sócios</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    -R$ 3M · +1.200 sócios · +7% Torcida
                  </div>
                </button>
              </div>

              {/* Council Meeting Shortcut & Active Pact Card */}
              <div className="rounded-2xl bg-[#0a1410] border border-emerald-400/30 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1 min-w-[240px]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <Landmark className="w-3.5 h-3.5" />
                    Conselho Deliberativo & Diretores
                  </div>
                  {presidentCareer.activeAgreement &&
                  presidentCareer.activeAgreement.status === 'active' ? (
                    <>
                      <div className="text-sm font-extrabold text-white">
                        Meta ativa: {presidentCareer.fanApproval}% /{' '}
                        {presidentCareer.activeAgreement.popularityTarget}% de popularidade
                      </div>
                      <div className="text-xs text-slate-400">
                        Restam{' '}
                        <strong className="text-amber-300 font-mono-tabular">
                          {presidentCareer.activeAgreement.deadlineMonthsLeft} meses
                        </strong>{' '}
                        · Bônus de{' '}
                        <strong className="text-emerald-300 font-mono-tabular">
                          +R$ {presidentCareer.activeAgreement.bonusCashM.toFixed(1)}M
                        </strong>{' '}
                        · Verba de mercado: R${' '}
                        {(presidentCareer.transferBudgetM ?? 0).toFixed(1)}M
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-extrabold text-white">
                        Negocie verba de transferências e metas com a diretoria
                      </div>
                      <div className="text-xs text-slate-400">
                        Convocar os 5 diretores para votação ao vivo, contrapropostas e bônus de desempenho.
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioSynth.playMicPowerOn();
                    setTab('board');
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer shrink-0"
                >
                  <Landmark className="w-4 h-4" />
                  Abrir Sala de Reunião
                </button>
              </div>
            </div>

            {/* Right: Activity Feed */}
            <div className="lg:col-span-4 bg-[#0a1410] border border-white/10 rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold text-lg text-white">Diário do Gabinete</h3>
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {presidentCareer.logs.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-[#060b09] border border-white/10 text-xs"
                  >
                    <div className="text-[10px] font-mono-tabular font-bold text-amber-300">
                      {item.monthLabel}
                    </div>
                    <p
                      className={`mt-0.5 leading-snug ${
                        item.tone === 'positive'
                          ? 'text-emerald-200'
                          : item.tone === 'negative'
                          ? 'text-rose-200'
                          : 'text-slate-300'
                      }`}
                    >
                      {item.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Full-width Interactive Popularity & Fan Approval Chart */}
            <div className="lg:col-span-12">
              <PresidentApprovalChart presidentCareer={presidentCareer} />
            </div>
          </div>
        )}

        {/* TAB: CONSELHO & DIRETORES */}
        {tab === 'board' && (
          <BoardMeetingPanel
            presidentCareer={presidentCareer}
            club={club}
            onUpdatePresidentCareer={onUpdatePresidentCareer}
          />
        )}

        {/* TAB 2: FINANÇAS & PATROCÍNIO */}
        {tab === 'finance' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-xl text-white">
                Balanço Mensal Estimado
              </h2>
              <div className="space-y-2 text-xs font-mono-tabular">
                {[
                  ['Bilheteria (2 jogos/mês)', monthlyFinance.ticketsM, true],
                  ['Sócio-Torcedor', monthlyFinance.membersM, true],
                  [`Patrocínio (${presidentCareer.sponsor.brand})`, monthlyFinance.sponsorM, true],
                  ['Folha Salarial (Elenco + Técnico)', -monthlyFinance.payrollM, false],
                  ['Juros da Dívida (2,5%/mês)', -monthlyFinance.debtInterestM, false],
                ].map(([label, val, pos]) => (
                  <div
                    key={String(label)}
                    className="flex justify-between p-3 rounded-lg bg-[#060b09] border border-white/10"
                  >
                    <span className="text-slate-300 font-sans">{label}</span>
                    <span className={pos ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                      {Number(val) >= 0 ? '+' : ''}R$ {Number(val).toFixed(1)}M
                    </span>
                  </div>
                ))}
                <div className="flex justify-between p-3.5 rounded-lg bg-white/5 border border-white/15 font-extrabold text-sm">
                  <span className="text-white font-sans">Saldo Líquido Mensal</span>
                  <span className={monthlyFinance.netM >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {monthlyFinance.netM >= 0 ? '+' : ''}R$ {monthlyFinance.netM.toFixed(1)}M
                  </span>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <div className="text-xs font-bold text-slate-300">Política de Ingressos</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['popular', 'Popular', '+Torcida'],
                      ['equilibrado', 'Equilibrado', 'Padrão'],
                      ['premium', 'Premium', '+Renda'],
                    ] as Array<[PresidentTicketPolicy, string, string]>
                  ).map(([id, label, hint]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdatePresidentCareer({ ...presidentCareer, ticketPolicy: id })}
                      className={`p-2.5 rounded-lg border text-xs cursor-pointer ${
                        presidentCareer.ticketPolicy === id
                          ? 'bg-amber-400/20 border-amber-400 text-white font-extrabold'
                          : 'bg-[#060b09] border-white/10 text-slate-300'
                      }`}
                    >
                      <div>{label}</div>
                      <div className="text-[10px] text-slate-400">{hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-xl text-white flex items-center gap-2">
                <Handshake className="w-5 h-5 text-amber-400" />
                Patrocinador Máster
              </h2>
              <div className="space-y-3">
                {PRESIDENT_SPONSOR_OFFERS.map((sp) => {
                  const active = presidentCareer.sponsor.id === sp.id;
                  const locked = presidentCareer.reputation < sp.minReputation;
                  return (
                    <div
                      key={sp.id}
                      className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400'
                          : 'bg-[#060b09] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="font-extrabold text-sm text-white">
                          {sp.brand}{' '}
                          <span className="text-[11px] font-normal text-slate-400">
                            · {sp.sector}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 font-mono-tabular mt-0.5">
                          +R$ {sp.monthlyIncomeM.toFixed(1)}M/mês · Bônus Título: R${' '}
                          {sp.titleBonusM}M · Exige Rep. {sp.minReputation}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={active || locked}
                        onClick={() => {
                          audioSynth.playBoardApplause('polite');
                          onUpdatePresidentCareer({
                            ...presidentCareer,
                            sponsor: sp,
                            fanApproval: Math.max(5, Math.min(100, presidentCareer.fanApproval + sp.fanDelta)),
                          });
                        }}
                        className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        {active ? 'Ativo' : locked ? `Rep. ${sp.minReputation}` : 'Assinar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TÉCNICO & ELENCO */}
        {tab === 'coach' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#0a1410] border border-emerald-400/40 rounded-2xl p-6 space-y-4 h-fit">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Técnico Atual
              </div>
              <h2 className="font-display font-extrabold text-3xl text-white">
                {presidentCareer.coach.name}
              </h2>
              <p className="text-xs text-slate-300">{presidentCareer.coach.style}</p>
              <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-tabular">
                <div className="p-3 rounded-lg bg-[#060b09] border border-white/10">
                  <div className="text-[10px] text-slate-400">Nota</div>
                  <div className="text-lg font-extrabold text-amber-300">
                    {presidentCareer.coach.rating}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#060b09] border border-white/10">
                  <div className="text-[10px] text-slate-400">Salário</div>
                  <div className="text-lg font-extrabold text-white">
                    R$ {presidentCareer.coach.monthlyWageM.toFixed(1)}M
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-xl text-white">
                Mercado de Treinadores
              </h2>
              <div className="space-y-2.5">
                {PRESIDENT_COACH_POOL.map((coach) => {
                  const isCurrent = coach.id === presidentCareer.coach.id;
                  const canAfford = presidentCareer.clubCashM >= coach.signingFeeM;
                  return (
                    <div
                      key={coach.id}
                      className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-400'
                          : 'bg-[#060b09] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-white">
                          {coach.name}{' '}
                          <span className="text-amber-300 font-mono-tabular">
                            (OVR {coach.rating})
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {coach.style} · Salário R$ {coach.monthlyWageM.toFixed(1)}M/mês · Luvas
                          R$ {coach.signingFeeM.toFixed(1)}M
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent || !canAfford}
                        onClick={() => {
                          audioSynth.playBoardApplause('enthusiastic');
                          onUpdatePresidentCareer({
                            ...presidentCareer,
                            coach,
                            clubCashM:
                              Math.round((presidentCareer.clubCashM - coach.signingFeeM) * 10) / 10,
                            fanApproval: Math.min(100, presidentCareer.fanApproval + (coach.rating >= 85 ? 5 : 1)),
                            logs: [
                              {
                                id: `coach-${Date.now()}`,
                                monthLabel: `${monthLabel}/${presidentCareer.seasonYear}`,
                                text: `Novo treinador contratado: ${coach.name} (-R$ ${coach.signingFeeM}M de luvas).`,
                                tone: 'positive' as const,
                              },
                              ...presidentCareer.logs,
                            ].slice(0, 20),
                          });
                        }}
                        className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        {isCurrent ? 'No Comando' : `Contratar (-R$ ${coach.signingFeeM}M)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: INFRAESTRUTURA */}
        {tab === 'infra' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {INFRA_META.map((item) => {
              const lvl = presidentCareer.infra[item.key];
              const cost = getInfraUpgradeCost(lvl);
              const maxed = lvl >= 5;
              const canAfford = presidentCareer.clubCashM >= cost;
              return (
                <div
                  key={item.key}
                  className="bg-[#0a1410] border border-white/10 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-extrabold text-xl text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                    <span className="font-mono-tabular text-xs font-extrabold px-2.5 py-1 rounded bg-amber-400/15 border border-amber-400/35 text-amber-300">
                      Nível {lvl}/5
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div
                        key={n}
                        className={`h-2 flex-1 rounded-full ${
                          n <= lvl ? 'bg-emerald-400' : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-emerald-300 font-semibold">
                      {item.benefit}
                    </span>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => {
                        audioSynth.playBoardApplause('polite');
                        onUpdatePresidentCareer(upgradePresidentInfra(presidentCareer, item.key));
                      }}
                      className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer shrink-0"
                    >
                      {maxed ? 'Nível Máximo' : `Evoluir (R$ ${cost}M)`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 5: HISTÓRICO */}
        {tab === 'history' && (
          <div className="space-y-5">
            <PresidentApprovalChart presidentCareer={presidentCareer} />

            <div className="bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-xl text-white">
                Temporadas Concluídas ({presidentCareer.history.length})
              </h2>
            {presidentCareer.history.length === 0 ? (
              <p className="text-xs text-slate-400">
                Avance os 12 meses da temporada {presidentCareer.seasonYear} para registrar seu primeiro balanço anual de gestão!
              </p>
            ) : (
              <div className="space-y-2.5">
                {presidentCareer.history.map((h) => (
                  <div
                    key={h.year}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#060b09] border border-white/10 text-xs"
                  >
                    <div>
                      <div className="font-display font-extrabold text-lg text-white flex items-center gap-2">
                        {h.year} · {h.leagueRank}º Lugar
                        {h.wonTitle && (
                          <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-300 text-[10px] font-bold uppercase">
                            Campeão
                          </span>
                        )}
                      </div>
                      <div className="text-slate-400">
                        Técnico: {h.coachName} · {h.wins}V {h.draws}E {h.losses}D ({h.points} pts)
                      </div>
                    </div>
                    <div
                      className={`font-mono-tabular font-extrabold text-sm ${
                        h.profitM >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      Balanço: {h.profitM >= 0 ? '+' : ''}R$ {h.profitM.toFixed(1)}M
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

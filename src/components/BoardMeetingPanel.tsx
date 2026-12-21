import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileSignature,
  Gavel,
  History,
  Landmark,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import {
  BOARD_STRATEGY_OPTIONS,
  BoardProposalEvaluation,
  BoardProposalParams,
  claimActiveAgreementBonus,
  commitBoardMeetingResult,
  ensureBoardDirectors,
  evaluateBoardProposal,
  MONTH_LABELS_PT,
} from '../data/presidentCareerUtils';
import { audioSynth } from '../engine/audioSynth';
import {
  BoardDirectorProfile,
  BoardNegotiationStrategy,
  Club,
  PresidentCareerState,
} from '../types/football';
import { ClubCrest } from './ClubCrest';

interface BoardMeetingPanelProps {
  presidentCareer: PresidentCareerState;
  club: Club;
  onUpdatePresidentCareer: (state: PresidentCareerState) => void;
}

const DIRECTOR_INITIALS: Record<BoardDirectorProfile['id'], string> = {
  council_president: 'HA',
  cfo: 'MT',
  football_vp: 'RM',
  marketing_vp: 'CD',
  fan_rep: 'WN',
};

const DIRECTOR_ACCENT: Record<BoardDirectorProfile['id'], string> = {
  council_president: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
  cfo: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/40',
  football_vp: 'bg-sky-400/20 text-sky-200 border-sky-400/40',
  marketing_vp: 'bg-violet-400/20 text-violet-200 border-violet-400/40',
  fan_rep: 'bg-orange-400/20 text-orange-200 border-orange-400/40',
};

const OUTCOME_BADGE: Record<
  'aprovado' | 'contraproposta' | 'rejeitado',
  { label: string; cls: string }
> = {
  aprovado: {
    label: 'Aprovado',
    cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45',
  },
  contraproposta: {
    label: 'Contraproposta',
    cls: 'bg-amber-400/20 text-amber-300 border-amber-400/45',
  },
  rejeitado: {
    label: 'Rejeitado',
    cls: 'bg-rose-500/20 text-rose-300 border-rose-400/45',
  },
};

export const BoardMeetingPanel: React.FC<BoardMeetingPanelProps> = ({
  presidentCareer,
  club,
  onUpdatePresidentCareer,
}) => {
  const initialSuggestedBudget = Math.max(
    10,
    Math.min(80, Math.round(presidentCareer.clubCashM * 0.55 + 8))
  );
  const initialSuggestedPop = Math.min(92, Math.max(55, presidentCareer.fanApproval + 6));

  const [requestedBudgetM, setRequestedBudgetM] = useState<number>(initialSuggestedBudget);
  const [popularityTarget, setPopularityTarget] = useState<number>(initialSuggestedPop);
  const [deadlineMonths, setDeadlineMonths] = useState<number>(6);
  const [strategy, setStrategy] = useState<BoardNegotiationStrategy>('consenso');
  const [submittedEval, setSubmittedEval] = useState<BoardProposalEvaluation | null>(null);
  const [submittedParams, setSubmittedParams] = useState<BoardProposalParams | null>(null);

  const monthKey = `${presidentCareer.seasonYear}-${presidentCareer.monthIndex}`;
  const monthLabel = `${MONTH_LABELS_PT[presidentCareer.monthIndex]}/${presidentCareer.seasonYear}`;
  const alreadyMetThisMonth = presidentCareer.lastBoardMeetingMonthKey === monthKey;

  const directors = ensureBoardDirectors(presidentCareer);
  const activeAgreement = presidentCareer.activeAgreement ?? null;
  const meetings = presidentCareer.boardMeetings ?? [];
  const transferBudgetM = presidentCareer.transferBudgetM ?? 0;

  const liveParams: BoardProposalParams = useMemo(
    () => ({
      requestedBudgetM,
      popularityTarget,
      deadlineMonths,
      strategy,
    }),
    [requestedBudgetM, popularityTarget, deadlineMonths, strategy]
  );

  const liveEval = useMemo(
    () => evaluateBoardProposal(presidentCareer, liveParams),
    [presidentCareer, liveParams]
  );

  const activeEval = submittedEval ?? liveEval;

  const handleSubmitVote = () => {
    if (alreadyMetThisMonth || presidentCareer.impeached) return;
    const evaluation = evaluateBoardProposal(presidentCareer, liveParams);
    setSubmittedParams(liveParams);
    setSubmittedEval(evaluation);
    if (evaluation.outcome === 'aprovado') {
      audioSynth.playBoardApplause('enthusiastic');
      audioSynth.playCameraFlashBurst(2);
    } else if (evaluation.outcome === 'contraproposta') {
      audioSynth.playPressMurmurReaction('neutral');
    } else {
      audioSynth.playPressMurmurReaction('tense');
    }
  };

  const handleFinalize = (mode: 'accept_primary' | 'accept_counter' | 'walk_away') => {
    const paramsToUse = submittedParams ?? liveParams;
    const evalToUse = submittedEval ?? liveEval;
    if (mode === 'accept_primary') {
      audioSynth.playBoardApplause('enthusiastic');
    } else if (mode === 'accept_counter') {
      audioSynth.playBoardApplause('polite');
    } else {
      audioSynth.playPressMurmurReaction('tense');
    }
    const next = commitBoardMeetingResult(presidentCareer, paramsToUse, evalToUse, mode);
    onUpdatePresidentCareer(next);
    setSubmittedEval(null);
    setSubmittedParams(null);
  };

  const handleClaimEarly = () => {
    audioSynth.playBoardApplause('enthusiastic');
    audioSynth.playCameraFlashBurst(2);
    onUpdatePresidentCareer(claimActiveAgreementBonus(presidentCareer));
  };

  const popGoalMet =
    activeAgreement &&
    activeAgreement.status === 'active' &&
    presidentCareer.fanApproval >= activeAgreement.popularityTarget;

  return (
    <div className="space-y-5">
      {/* Header Room Banner */}
      <div className="rounded-2xl bg-[#0a1410] border border-amber-400/35 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <ClubCrest club={club} size={48} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
              <Landmark className="w-3.5 h-3.5" />
              Sala do Conselho Deliberativo · {monthLabel}
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
              Reunião com Conselheiros & Diretores
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Negocie verba de transferências e assuma metas de popularidade para conquistar votos e bônus de caixa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-tabular">
          <div className="px-3.5 py-2 rounded-xl bg-[#060b09] border border-white/10">
            <div className="text-[10px] text-slate-400 font-sans">Verba de Mercado</div>
            <div className="font-extrabold text-emerald-300 text-sm">
              R$ {transferBudgetM.toFixed(1)}M
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#060b09] border border-white/10">
            <div className="text-[10px] text-slate-400 font-sans">Apoio Conselho</div>
            <div className="font-extrabold text-amber-300 text-sm">
              {presidentCareer.boardApproval}%
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#060b09] border border-white/10">
            <div className="text-[10px] text-slate-400 font-sans">Popularidade Atual</div>
            <div className="font-extrabold text-sky-300 text-sm">
              {presidentCareer.fanApproval}%
            </div>
          </div>
        </div>
      </div>

      {/* Active Pact Progress */}
      {activeAgreement && (
        <div
          className={`rounded-2xl p-5 border flex flex-wrap items-center justify-between gap-4 ${
            activeAgreement.status === 'met'
              ? 'bg-emerald-500/10 border-emerald-400/45'
              : activeAgreement.status === 'missed'
              ? 'bg-rose-500/10 border-rose-400/45'
              : 'bg-[#0a1410] border-sky-400/40'
          }`}
        >
          <div className="space-y-2 flex-1 min-w-[260px]">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                {activeAgreement.status === 'active'
                  ? `Meta Ativa · Assinada em ${activeAgreement.signedAtLabel}`
                  : activeAgreement.status === 'met'
                  ? 'Meta Cumprida!'
                  : 'Meta Não Atingida'}
              </span>
              {activeAgreement.status === 'active' && (
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200 font-mono-tabular font-bold text-[11px]">
                  {activeAgreement.deadlineMonthsLeft}{' '}
                  {activeAgreement.deadlineMonthsLeft === 1 ? 'mês restante' : 'meses restantes'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-200">
              <span>
                Verba liberada:{' '}
                <strong className="font-mono-tabular text-emerald-300">
                  R$ {activeAgreement.transferBudgetGrantedM.toFixed(1)}M
                </strong>
              </span>
              <span>
                Meta de torcida:{' '}
                <strong className="font-mono-tabular text-sky-300">
                  {presidentCareer.fanApproval}% / {activeAgreement.popularityTarget}%
                </strong>
              </span>
              <span>
                Bônus:{' '}
                <strong className="font-mono-tabular text-amber-300">
                  +R$ {activeAgreement.bonusCashM.toFixed(1)}M
                </strong>
              </span>
              <span className="text-slate-400">
                Risco se falhar: -{activeAgreement.penaltyBoard}% Conselho
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-[#060b09] border border-white/10 overflow-hidden max-w-xl">
              <div
                className={`h-full transition-all duration-300 ${
                  presidentCareer.fanApproval >= activeAgreement.popularityTarget
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((presidentCareer.fanApproval / activeAgreement.popularityTarget) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {popGoalMet && (
            <button
              type="button"
              onClick={handleClaimEarly}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer shrink-0"
            >
              <Trophy className="w-4 h-4" />
              Resgatar Bônus (+R$ {activeAgreement.bonusCashM.toFixed(1)}M)
            </button>
          )}
        </div>
      )}

      {/* Main Split: Left = Negotiation Controls / Right = Roundtable of Directors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Proposal Controls & Vote Outcome */}
        <div className="lg:col-span-5 space-y-4">
          {submittedEval && submittedParams ? (
            <div className="rounded-2xl bg-[#0a1410] border border-amber-400/55 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Gavel className="w-4 h-4" />
                  Apuração da Votação
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                    OUTCOME_BADGE[submittedEval.outcome].cls
                  }`}
                >
                  {OUTCOME_BADGE[submittedEval.outcome].label}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl bg-[#060b09] border border-white/10">
                <div>
                  <div className="text-[11px] text-slate-400">Placar Final</div>
                  <div className="font-display font-extrabold text-3xl text-white font-mono-tabular">
                    {submittedEval.votesFor} × {submittedEval.votesAgainst}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-300 space-y-0.5">
                  <div>
                    <span className="text-emerald-300 font-bold">{submittedEval.votesFor}</span> a favor
                  </div>
                  <div>
                    <span className="text-amber-300 font-bold">{submittedEval.votesUndecided}</span>{' '}
                    indecisos
                  </div>
                  <div>
                    <span className="text-rose-300 font-bold">{submittedEval.votesAgainst}</span> contra
                  </div>
                </div>
              </div>

              {submittedEval.outcome === 'aprovado' && (
                <div className="space-y-3">
                  <p className="text-xs text-emerald-200 leading-relaxed">
                    O Conselho aprovou integralmente sua pauta! Serão liberados{' '}
                    <strong className="font-mono-tabular">R$ {submittedParams.requestedBudgetM}M</strong>{' '}
                    em verba de transferências (+R${' '}
                    {(submittedParams.requestedBudgetM * 0.35).toFixed(1)}M imediatos em caixa) com meta
                    de <strong className="font-mono-tabular">{submittedParams.popularityTarget}%</strong>{' '}
                    de popularidade em {submittedParams.deadlineMonths} meses.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleFinalize('accept_primary')}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    <FileSignature className="w-4 h-4" />
                    Assinar Ata & Liberar Verba
                  </button>
                </div>
              )}

              {submittedEval.outcome === 'contraproposta' && (
                <div className="space-y-3">
                  <p className="text-xs text-amber-200 leading-relaxed">
                    A mesa ficou dividida e apresentou uma <strong>contraproposta</strong> para viabilizar o acordo ainda nesta reunião:
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-lg bg-[#060b09] border border-white/10">
                      <div className="text-[10px] text-slate-400">Seu Pedido</div>
                      <div className="font-mono-tabular font-bold text-white mt-0.5">
                        R$ {submittedParams.requestedBudgetM}M
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-400">
                        Meta {submittedParams.popularityTarget}%
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-400/10 border border-amber-400/45">
                      <div className="text-[10px] text-amber-300 font-bold">Contraproposta</div>
                      <div className="font-mono-tabular font-extrabold text-emerald-300 mt-0.5">
                        R$ {submittedEval.counterOfferBudgetM}M
                      </div>
                      <div className="font-mono-tabular text-[11px] text-sky-300">
                        Meta {submittedEval.counterOfferPopularityTarget}%
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleFinalize('accept_counter')}
                      className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Aceitar Contraproposta
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFinalize('walk_away')}
                      className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-rose-500/25 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Encerrar sem Acordo
                    </button>
                  </div>
                </div>
              )}

              {submittedEval.outcome === 'rejeitado' && (
                <div className="space-y-3">
                  <p className="text-xs text-rose-200 leading-relaxed">
                    Sua proposta não atingiu quorum. O CFO recomendou um teto mais próximo de{' '}
                    <strong className="font-mono-tabular">
                      R$ {submittedEval.recommendedMaxBudgetM}M
                    </strong>{' '}
                    ou uma meta de popularidade mais firme.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedEval(null);
                        setSubmittedParams(null);
                        setRequestedBudgetM(
                          Math.max(10, Math.min(requestedBudgetM, submittedEval.recommendedMaxBudgetM))
                        );
                      }}
                      className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Reajustar Termos
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFinalize('walk_away')}
                      className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-rose-500/25 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Encerrar sem Acordo
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#0a1410] border border-white/10 p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-extrabold text-lg text-white flex items-center gap-2">
                  <Scale className="w-4 h-4 text-amber-400" />
                  Pauta da Negociação
                </h3>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  Teto seguro CFO: R$ {liveEval.recommendedMaxBudgetM}M
                </span>
              </div>

              {/* Transfer Budget Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-400" />
                    Orçamento de Transferências
                  </span>
                  <span
                    className={`font-mono-tabular font-extrabold text-sm ${
                      requestedBudgetM > liveEval.recommendedMaxBudgetM
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    R$ {requestedBudgetM}M
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={requestedBudgetM}
                  onChange={(e) => setRequestedBudgetM(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono-tabular">
                  <span>R$ 5M (Enxuto)</span>
                  <span>Caixa atual: R$ {presidentCareer.clubCashM.toFixed(1)}M</span>
                  <span>R$ 100M (Pesado)</span>
                </div>
              </div>

              {/* Popularity Target Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    Meta de Popularidade da Torcida
                  </span>
                  <span className="font-mono-tabular font-extrabold text-sm text-sky-300">
                    {popularityTarget}%
                  </span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={95}
                  step={1}
                  value={popularityTarget}
                  onChange={(e) => setPopularityTarget(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono-tabular">
                  <span>45%</span>
                  <span>Atual: {presidentCareer.fanApproval}%</span>
                  <span>95%</span>
                </div>
              </div>

              {/* Deadline Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">Prazo para Cumprir Meta</span>
                  <span className="font-mono-tabular font-extrabold text-amber-300">
                    {deadlineMonths} meses
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={9}
                  step={1}
                  value={deadlineMonths}
                  onChange={(e) => setDeadlineMonths(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono-tabular">
                  <span>3 meses (Curto)</span>
                  <span>6 meses (Padrão)</span>
                  <span>9 meses (Longo)</span>
                </div>
              </div>

              {/* Negotiation Strategy */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">Estratégia na Mesa</div>
                <div className="grid grid-cols-2 gap-2">
                  {BOARD_STRATEGY_OPTIONS.map((opt) => {
                    const active = strategy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStrategy(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-400/15 border-amber-400 text-white'
                            : 'bg-[#060b09] border-white/10 hover:border-white/25 text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                          {opt.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Projection Bar */}
              <div className="p-3.5 rounded-xl bg-[#060b09] border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold">Projeção de Votação</span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      OUTCOME_BADGE[liveEval.outcome].cls
                    }`}
                  >
                    {liveEval.votesFor} × {liveEval.votesAgainst} ·{' '}
                    {OUTCOME_BADGE[liveEval.outcome].label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-mono-tabular">
                  <div className="text-emerald-300">
                    Bônus meta: +R$ {liveEval.bonusCashM.toFixed(1)}M
                  </div>
                  <div className="text-rose-300 text-right">
                    Penalidade: -{liveEval.penaltyBoard}% Apoio
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={alreadyMetThisMonth || presidentCareer.impeached}
                onClick={handleSubmitVote}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                <Gavel className="w-4 h-4" />
                {alreadyMetThisMonth
                  ? 'Reunião deste mês já realizada'
                  : 'Submeter à Votação do Conselho'}
              </button>
              {alreadyMetThisMonth && (
                <p className="text-[11px] text-slate-400 text-center">
                  Avance o mês no cabeçalho para convocar uma nova sessão extraordinária do Conselho.
                </p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: 5 Directors Roundtable */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="font-display font-extrabold text-lg text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Mesa Diretora & Conselheiros ({directors.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              {submittedEval ? 'Votos registrados' : 'Reação ao vivo à proposta'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {activeEval.votes.map(({ director, supportScore, vote, quote }) => {
              const voteUI =
                vote === 'sim'
                  ? {
                      label: 'A Favor',
                      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/45',
                      Icon: ThumbsUp,
                    }
                  : vote === 'indeciso'
                  ? {
                      label: 'Indeciso',
                      cls: 'bg-amber-400/15 text-amber-300 border-amber-400/45',
                      Icon: AlertTriangle,
                    }
                  : {
                      label: 'Contra',
                      cls: 'bg-rose-500/15 text-rose-300 border-rose-400/45',
                      Icon: ThumbsDown,
                    };
              const VoteIcon = voteUI.Icon;
              return (
                <div
                  key={director.id}
                  className="rounded-xl bg-[#0a1410] border border-white/10 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full border flex items-center justify-center font-display font-extrabold text-xs shrink-0 ${
                          DIRECTOR_ACCENT[director.id]
                        }`}
                      >
                        {DIRECTOR_INITIALS[director.id]}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-white truncate">
                          {director.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {director.role} · <span className="text-slate-300">{director.archetype}</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 ${voteUI.cls}`}
                    >
                      <VoteIcon className="w-3 h-3" />
                      {voteUI.label} · {supportScore}%
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 bg-[#060b09] border border-white/8 rounded-lg px-3 py-2 leading-relaxed">
                    “{quote}”
                  </p>

                  <div className="flex items-center gap-3 text-[10px] text-slate-400">
                    <span className="font-semibold shrink-0">
                      Confiança: <strong className="text-slate-200 font-mono-tabular">{director.trust}%</strong>
                    </span>
                    <div className="h-1.5 flex-1 rounded-full bg-[#060b09] overflow-hidden">
                      <div
                        className={`h-full ${
                          director.trust >= 65
                            ? 'bg-emerald-400'
                            : director.trust >= 45
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                        }`}
                        style={{ width: `${director.trust}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Previous Meetings Minutes */}
      <div className="rounded-2xl bg-[#0a1410] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <History className="w-4 h-4 text-amber-300" />
            Atas de Reuniões Anteriores ({meetings.length})
          </h3>
        </div>
        {meetings.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#060b09] border border-white/10 text-xs text-slate-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            Nenhuma reunião registrada ainda. Ajuste os valores acima e submeta sua primeira proposta ao Conselho Deliberativo!
          </div>
        ) : (
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-[#060b09] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular font-bold text-amber-300">
                      {m.monthLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        OUTCOME_BADGE[m.outcome].cls
                      }`}
                    >
                      {OUTCOME_BADGE[m.outcome].label}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      Placar {m.votesFor}×{m.votesAgainst}
                    </span>
                  </div>
                  <p className="text-slate-300">{m.summary}</p>
                </div>
                <div className="flex items-center gap-3 font-mono-tabular shrink-0">
                  {m.outcome === 'rejeitado' ? (
                    <span className="text-rose-300 flex items-center gap-1 font-bold">
                      <XCircle className="w-3.5 h-3.5" /> R$ 0M
                    </span>
                  ) : (
                    <span className="text-emerald-300 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> R$ {m.approvedBudgetM}M
                    </span>
                  )}
                  <span className="text-sky-300 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> {m.popularityTarget}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

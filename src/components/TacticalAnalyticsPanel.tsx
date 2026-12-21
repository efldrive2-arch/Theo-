import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Crosshair,
  Flame,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wand2,
} from 'lucide-react';
import { FORMATIONS, autoArrangeBestLineup, getPositionFitInfo } from '../data/careerUtils';
import {
  FormationEvaluation,
  analyzeCareerTactics,
} from '../data/tacticalAnalytics';
import {
  CareerState,
  Club,
  Competition,
  Fixture,
  FormationId,
  SquadPlayer,
  TeamTactics,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

interface TacticalAnalyticsPanelProps {
  career: CareerState;
  club: Club;
  activeComp: Competition | null;
  nextFixture: Fixture | null;
  onApplyRecommendation: (nextTactics: TeamTactics, autoArrange?: boolean) => void;
  onPromoteBenchPlayer?: (starter: SquadPlayer, challenger: SquadPlayer) => void;
  onInspectPlayer?: (player: SquadPlayer) => void;
}

const FORMATION_SLOT_COLORS: Record<'gk' | 'def' | 'mid' | 'att', string> = {
  gk: '#f59e0b',
  def: '#38bdf8',
  mid: '#10b981',
  att: '#f43f5e',
};

export const TacticalAnalyticsPanel: React.FC<TacticalAnalyticsPanelProps> = ({
  career,
  club,
  activeComp,
  nextFixture,
  onApplyRecommendation,
  onPromoteBenchPlayer,
  onInspectPlayer,
}) => {
  const analytics = useMemo(
    () =>
      analyzeCareerTactics({
        club,
        squad: career.squad,
        tactics: career.tactics,
        seasonState: career.seasonState,
        nextFixture,
        competition: activeComp,
      }),
    [club, career.squad, career.tactics, career.seasonState, nextFixture, activeComp]
  );

  const [inspectedFormation, setInspectedFormation] = useState<FormationId>(
    analytics.recommendation.recommendedFormation
  );
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const selectedEval: FormationEvaluation =
    analytics.formations.find((f) => f.formation === inspectedFormation) ??
    analytics.formations[0];

  const previewLineup = useMemo(
    () => autoArrangeBestLineup(career.squad, selectedEval.formation).slice(0, 11),
    [career.squad, selectedEval.formation]
  );

  const handleApply = (tacticsToApply: TeamTactics, autoArrange: boolean, label: string) => {
    onApplyRecommendation(
      {
        ...tacticsToApply,
        substitutionPlan: career.tactics.substitutionPlan ?? career.substitutionPlan,
      },
      autoArrange
    );
    setAppliedBanner(label);
    setTimeout(() => setAppliedBanner(null), 3500);
  };

  const { squadReport, opponentScout, recommendation } = analytics;

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-semibold">
            <span>Nota Média do Elenco</span>
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular font-extrabold text-2xl text-white">
              {squadReport.avgTeamForm.toFixed(1)}
            </span>
            <span className="text-[11px] text-emerald-400 font-semibold">
              {squadReport.hasMatchSample
                ? `${squadReport.matchesRecorded} jogo(s)`
                : 'Base técnica'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            OVR Médio Titular: <strong className="text-slate-200">{squadReport.avgStartingOvr}</strong>
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-semibold">
            <span>Eficiência de Passe</span>
            <Target className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular font-extrabold text-2xl text-sky-300">
              {squadReport.passAccuracyPct}%
            </span>
            <span className="text-[11px] text-slate-400">
              PAS méd {squadReport.avgPassing}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-400"
              style={{ width: `${squadReport.passAccuracyPct}%` }}
            />
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-semibold">
            <span>Conversão & Ataque</span>
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular font-extrabold text-2xl text-amber-400">
              {squadReport.shotConversionPct}%
            </span>
            <span className="text-[11px] text-slate-400">
              {squadReport.totalGoals}G / {squadReport.totalAssists}A
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {squadReport.totalShots > 0
              ? `${squadReport.totalShots} finalizações · ${squadReport.totalTackles} desarmes`
              : `Velocidade média ${squadReport.avgPace} · DEF ${squadReport.avgDefending}`}
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-semibold">
            <span>Índice Tático Atual</span>
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular font-extrabold text-2xl text-white">
              {recommendation.currentEval.compositeScore}
              <span className="text-xs text-slate-400 font-normal">/100</span>
            </span>
            {recommendation.scoreDelta > 0 ? (
              <span className="text-[11px] font-bold text-emerald-400 flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5" />+{recommendation.scoreDelta} com{' '}
                {recommendation.recommendedFormation}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-emerald-400">
                Esquema ideal ativo
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Vitória estimada:{' '}
            <strong className="text-amber-300">
              {recommendation.recommendedEval.projectedWinProb}%
            </strong>
          </div>
        </div>
      </div>

      {/* Opponent Scouting & Primary Recommendation Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Opponent Scouting Card */}
        <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 flex flex-col justify-between space-y-4">
          {opponentScout ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Scout do Próximo Adversário · Rodada {opponentScout.round}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/8 text-[10px] font-bold text-amber-300">
                    {opponentScout.isHome ? 'Mandante' : 'Visitante'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#080e11] border border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest club={opponentScout.opponent} size={46} />
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-lg text-white truncate">
                        {opponentScout.opponent.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {opponentScout.rank}º lugar · {opponentScout.points} pts ·{' '}
                        {opponentScout.venueName}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-slate-400 uppercase">OVR Rival</div>
                    <div className="font-mono-tabular font-extrabold text-xl text-amber-400">
                      {opponentScout.oppSectors.ovr}
                    </div>
                  </div>
                </div>

                {/* Recent form + Threat profile */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Forma recente:</span>
                    {opponentScout.recentForm.length === 0 ? (
                      <span className="text-[11px] text-slate-500">Sem jogos</span>
                    ) : (
                      opponentScout.recentForm.slice(-5).map((f, idx) => (
                        <span
                          key={idx}
                          className={`w-5 h-5 rounded flex items-center justify-center font-mono-tabular text-[10px] font-extrabold ${
                            f === 'V'
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : f === 'E'
                              ? 'bg-amber-500/25 text-amber-300'
                              : 'bg-rose-500/25 text-rose-300'
                          }`}
                        >
                          {f}
                        </span>
                      ))
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/25 text-[11px] font-bold text-sky-300">
                    {opponentScout.threatTag}
                  </span>
                </div>

                {/* Sector vs Sector Comparison */}
                <div className="space-y-2.5 pt-1">
                  {[
                    {
                      label: 'Seu Ataque vs Defesa Rival',
                      userVal: opponentScout.userSectors.att,
                      oppVal: opponentScout.oppSectors.def,
                      delta: opponentScout.deltas.attVsDef,
                    },
                    {
                      label: 'Meio-Campo vs Meio Rival',
                      userVal: opponentScout.userSectors.mid,
                      oppVal: opponentScout.oppSectors.mid,
                      delta: opponentScout.deltas.midVsMid,
                    },
                    {
                      label: 'Sua Defesa vs Ataque Rival',
                      userVal: opponentScout.userSectors.def,
                      oppVal: opponentScout.oppSectors.att,
                      delta: opponentScout.deltas.defVsAtt,
                    },
                  ].map((row) => {
                    const userPct = Math.min(100, Math.max(30, row.userVal));
                    const oppPct = Math.min(100, Math.max(30, row.oppVal));
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">{row.label}</span>
                          <span
                            className={`font-mono-tabular font-bold ${
                              row.delta > 0
                                ? 'text-emerald-400'
                                : row.delta < 0
                                ? 'text-rose-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {row.userVal} vs {row.oppVal} ({row.delta > 0 ? `+${row.delta}` : row.delta})
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 h-1.5">
                          <div className="rounded-full bg-slate-800 overflow-hidden flex justify-end">
                            <div
                              className="h-full rounded-full bg-emerald-400"
                              style={{ width: `${userPct}%` }}
                            />
                          </div>
                          <div className="rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-rose-400"
                              style={{ width: `${oppPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs text-slate-300 leading-relaxed">
                {opponentScout.scoutSummary}
              </div>
            </>
          ) : (
            <div className="space-y-3 my-auto">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Análise Geral da Temporada
              </div>
              <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-2">
                <div className="font-display font-bold text-lg text-white">
                  Sem confronto pendente na rodada
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  A análise está calibrada com base na média da competição (OVR{' '}
                  <strong className="text-amber-300">{analytics.leagueAvgOvr}</strong>) e no
                  rendimento acumulado do seu elenco.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: Recommended Adjustment Action Card */}
        <div className="lg:col-span-7 bg-[#0d1519] border border-emerald-500/30 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display font-extrabold text-xl text-white">
                  Ajuste Tático Recomendado
                </h2>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                  recommendation.isAlreadyOptimal
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-400/20 text-amber-300'
                }`}
              >
                {recommendation.isAlreadyOptimal
                  ? 'Configuração Atual Otimizada'
                  : `Sugestão: ${recommendation.recommendedFormation} (${recommendation.recommendedEval.styleTag})`}
              </span>
            </div>

            {/* Adjustment Diff Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {recommendation.tacticalAdjustments.map((adj) => (
                <div
                  key={adj.label}
                  className={`p-3 rounded-lg border ${
                    adj.changed
                      ? 'bg-emerald-500/10 border-emerald-400/35'
                      : 'bg-[#080e11] border-white/10'
                  }`}
                >
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">
                    {adj.label}
                  </div>
                  {adj.changed ? (
                    <div className="mt-1 space-y-0.5">
                      <div className="text-[11px] text-slate-400 line-through truncate">
                        {adj.from}
                      </div>
                      <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3 shrink-0" />
                        <span className="truncate">{adj.to}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs font-bold text-white truncate">
                      {adj.to}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Reasons list */}
            <div className="rounded-xl bg-[#080e11] border border-white/10 p-3.5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Fundamentos da Recomendação
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {recommendation.reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            {appliedBanner && (
              <div className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {appliedBanner}
              </div>
            )}
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() =>
                  handleApply(
                    recommendation.recommendedEval.suggestedTactics,
                    false,
                    `Tática ${recommendation.recommendedFormation} aplicada ao plano de jogo.`
                  )
                }
                className="flex-1 min-w-[200px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
              >
                <Shield className="w-4 h-4" />
                Aplicar Ajuste Sugerido ({recommendation.recommendedFormation})
              </button>
              <button
                onClick={() =>
                  handleApply(
                    recommendation.recommendedEval.suggestedTactics,
                    true,
                    `Tática ${recommendation.recommendedFormation} aplicada e 11 titulares reorganizados.`
                  )
                }
                className="flex-1 min-w-[210px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                Aplicar + Auto-Escalar Melhor 11
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5-Formation Matrix + SVG Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-xl text-white">
                Matriz Comparativa de Formações
              </h3>
              <p className="text-xs text-slate-400">
                Clique em qualquer esquema para inspecionar o encaixe dos 11 titulares no campo.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              Ordenado por eficiência geral
            </span>
          </div>

          <div className="space-y-2.5">
            {analytics.formations.map((fEval, rankIdx) => {
              const isSelected = fEval.formation === selectedEval.formation;
              const isCurrent = fEval.formation === career.tactics.formation;
              const isRecommended = rankIdx === 0;
              return (
                <div
                  key={fEval.formation}
                  onClick={() => setInspectedFormation(fEval.formation)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-emerald-500/12 border-emerald-400'
                      : 'bg-[#080e11] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular font-extrabold text-base text-white px-2.5 py-1 rounded bg-white/8">
                        {fEval.formation}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-white">{fEval.styleTag}</span>
                          {isRecommended && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-[10px] font-bold text-emerald-300">
                              Ideal
                            </span>
                          )}
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-[10px] font-bold text-amber-300">
                              Atual
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Naturais: <strong className="text-slate-200">{fEval.naturalSlots}/11</strong> ·
                          OVR XI: <strong className="text-slate-200">{fEval.projectedXIovr}</strong> ·
                          Prob. Vitória: <strong className="text-amber-300">{fEval.projectedWinProb}%</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400">Índice</div>
                        <div className="font-mono-tabular font-extrabold text-lg text-emerald-400">
                          {fEval.compositeScore}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApply(
                            fEval.suggestedTactics,
                            true,
                            `Esquema ${fEval.formation} e melhor 11 aplicados.`
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-[11px] font-bold text-white transition-colors cursor-pointer"
                      >
                        Usar
                      </button>
                    </div>
                  </div>

                  {/* Mini Dual Bars: Squad Fit vs Opponent Matchup */}
                  <div className="grid grid-cols-2 gap-3 mt-2.5 text-[10px]">
                    <div>
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>Encaixe do Elenco</span>
                        <span className="font-mono-tabular text-sky-300 font-bold">
                          {fEval.squadFitScore}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-400"
                          style={{ width: `${fEval.squadFitScore}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span>Matchup vs Rival</span>
                        <span className="font-mono-tabular text-emerald-300 font-bold">
                          {fEval.matchupScore}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${fEval.matchupScore}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SVG Mini-Pitch Preview + Trade-offs */}
        <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-xl text-white">
                Projeção no Campo · {selectedEval.formation}
              </h3>
              <p className="text-[11px] text-slate-400">
                Distribuição sugerida para os 11 melhores disponíveis
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-bold text-emerald-400">
              {selectedEval.naturalSlots} Naturais
            </span>
          </div>

          <div className="relative w-full aspect-[4/3] rounded-xl bg-gradient-to-b from-[#0e4a2b] to-[#082d1a] border border-white/20 overflow-hidden">
            <svg viewBox="0 0 400 300" className="w-full h-full">
              {/* Pitch markings */}
              <rect
                x="16"
                y="14"
                width="368"
                height="272"
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.5"
              />
              <line
                x1="200"
                y1="14"
                x2="200"
                y2="286"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.5"
              />
              <circle
                cx="200"
                cy="150"
                r="34"
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.5"
              />
              <rect
                x="16"
                y="84"
                width="46"
                height="132"
                fill="none"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="1.5"
              />
              <rect
                x="338"
                y="84"
                width="46"
                height="132"
                fill="none"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="1.5"
              />

              {FORMATIONS[selectedEval.formation].map((slot, idx) => {
                const player = previewLineup[idx];
                const xPct = Math.max(0.08, Math.min(0.92, (slot.x + 1.05) / 1.55));
                const yPct = Math.max(0.11, Math.min(0.89, (slot.z + 0.9) / 1.8));
                const cx = xPct * 400;
                const cy = yPct * 300;
                const color = FORMATION_SLOT_COLORS[slot.role];
                const fit = player ? getPositionFitInfo(player.position, slot.label) : null;
                const lastName = player ? player.name.split(' ').slice(-1)[0] : slot.label;

                return (
                  <g key={`${slot.label}-${idx}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={13}
                      fill={color}
                      stroke={fit?.label === 'Improvisado' ? '#f59e0b' : '#ffffff'}
                      strokeWidth={fit?.label === 'Improvisado' ? 2.5 : 1.5}
                    />
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill="#071014"
                    >
                      {slot.label}
                    </text>
                    <rect
                      x={cx - 28}
                      y={cy + 15}
                      width="56"
                      height="13"
                      rx="3"
                      fill="rgba(0,0,0,0.75)"
                    />
                    <text
                      x={cx}
                      y={cy + 24}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#f8fafc"
                    >
                      {lastName} ({player?.rating ?? '-'})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#080e11] border border-emerald-500/20 space-y-1">
              <div className="text-[10px] font-bold uppercase text-emerald-400">Pontos Fortes</div>
              {selectedEval.pros.length ? (
                selectedEval.pros.map((pro, i) => (
                  <div key={i} className="text-[11px] text-slate-300">
                    • {pro}
                  </div>
                ))
              ) : (
                <div className="text-[11px] text-slate-400">• Distribuição equilibrada</div>
              )}
            </div>
            <div className="p-3 rounded-lg bg-[#080e11] border border-amber-500/20 space-y-1">
              <div className="text-[10px] font-bold uppercase text-amber-400">Pontos de Atenção</div>
              {selectedEval.cons.length ? (
                selectedEval.cons.map((con, i) => (
                  <div key={i} className="text-[11px] text-slate-300">
                    • {con}
                  </div>
                ))
              ) : (
                <div className="text-[11px] text-slate-400">• Sem vulnerabilidades críticas</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Squad Sector Performance & Alerts / Bench Challengers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sector Metrics & Key Leaders */}
        <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="font-display font-bold text-xl text-white">
              Rendimento por Setor & Lideranças
            </h3>
            <p className="text-xs text-slate-400">
              Métricas acumuladas da temporada e equilíbrio técnico do grupo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {squadReport.sectors.map((sec) => (
              <div
                key={sec.id}
                className="p-3.5 rounded-xl bg-[#080e11] border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-white">{sec.label}</div>
                    <div className="text-[10px] text-slate-400">{sec.playerCount} atletas</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tabular font-extrabold text-base text-amber-400">
                      {sec.avgOvr} OVR
                    </div>
                    <div className="text-[10px] text-emerald-400 font-semibold">
                      Nota {sec.avgForm.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>{sec.keyMetricLabel}</span>
                    <span className="font-mono-tabular text-white font-bold">
                      {sec.keyMetricValue}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${Math.min(100, sec.keyMetricValue)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-white/8">
                  {sec.id === 'GOL' ? (
                    <span>Defesas: <strong className="text-white">{sec.saves}</strong></span>
                  ) : (
                    <>
                      <span>Gols: <strong className="text-emerald-400">{sec.goals}</strong></span>
                      <span>Assist: <strong className="text-sky-300">{sec.assists}</strong></span>
                      <span>Desarmes: <strong className="text-amber-300">{sec.tackles}</strong></span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Squad Leaders */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {(
              [
                ['Artilheiro', squadReport.topScorer, (p: SquadPlayer) => `${p.seasonStats?.goals ?? 0} gols · FIN ${p.shooting}`],
                ['Garçom', squadReport.topPlaymaker, (p: SquadPlayer) => `${p.seasonStats?.assists ?? 0} assist · PAS ${p.passing}`],
                ['Xerife', squadReport.defensiveAnchor, (p: SquadPlayer) => `${p.seasonStats?.tackles ?? 0} des · DEF ${p.defending ?? p.rating - 10}`],
                ['Destaque', squadReport.highestRated, (p: SquadPlayer) => `Nota ${(p.seasonStats?.avgRating ?? 6.5).toFixed(1)} · OVR ${p.rating}`],
              ] as const
            ).map(([role, player, metricFn]) =>
              player ? (
                <button
                  key={role}
                  type="button"
                  onClick={() => onInspectPlayer?.(player)}
                  className="p-2.5 rounded-lg bg-[#080e11] border border-white/10 hover:border-emerald-400/50 text-left cursor-pointer transition-colors"
                >
                  <div className="text-[10px] font-bold uppercase text-emerald-400 mb-1.5">
                    {role}
                  </div>
                  <div className="flex items-center gap-2">
                    <PlayerAvatarPhoto
                      name={player.name}
                      clubName={club.name}
                      playerPhotoUrl={player.playerPhotoUrl ?? player.photoUrl}
                      number={player.number}
                      primaryColor={club.colors.primary}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white truncate">
                        {player.name.split(' ').slice(-1)[0]}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {metricFn(player)}
                      </div>
                    </div>
                  </div>
                </button>
              ) : null
            )}
          </div>
        </div>

        {/* Alerts & Bench Challengers */}
        <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              Alertas & Disputa por Vaga
            </h3>
            <span className="text-[11px] text-slate-400">
              {squadReport.alerts.length} aviso(s)
            </span>
          </div>

          {squadReport.alerts.length === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              Elenco sem alertas disciplinares, lesões ou improvisações críticas no 11 inicial.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {squadReport.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                    alert.severity === 'warn'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-100'
                      : alert.severity === 'opportunity'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                  }`}
                >
                  {alert.severity === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  ) : alert.severity === 'opportunity' ? (
                    <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Users className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{alert.title}</div>
                    <div className="text-[11px] opacity-85 mt-0.5">{alert.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Bench Challengers */}
          <div className="border-t border-white/10 pt-3 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
              Reservas Pedindo Passagem
            </div>
            {squadReport.benchChallengers.length === 0 ? (
              <p className="text-xs text-slate-400">
                Os 11 titulares atuais estão acima das opções equivalentes do banco.
              </p>
            ) : (
              <div className="space-y-2">
                {squadReport.benchChallengers.map((item) => (
                  <div
                    key={`${item.challenger.id ?? item.challenger.name}-${item.starterSlot}`}
                    className="p-2.5 rounded-lg bg-[#080e11] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        <span className="text-emerald-400">{item.challenger.name}</span>{' '}
                        <span className="text-slate-400 font-normal">no lugar de</span>{' '}
                        {item.starter.name} ({item.starterSlot})
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{item.reason}</div>
                    </div>
                    {onPromoteBenchPlayer && (
                      <button
                        type="button"
                        onClick={() => onPromoteBenchPlayer(item.starter, item.challenger)}
                        className="px-2.5 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] shrink-0 cursor-pointer"
                      >
                        Promover
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

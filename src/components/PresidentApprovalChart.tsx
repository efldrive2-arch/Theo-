import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp, Minus, Activity, Target } from 'lucide-react';
import {
  computePresidentPopularity,
  ensureApprovalHistory,
} from '../data/presidentCareerUtils';
import { PresidentApprovalPoint, PresidentCareerState } from '../types/football';

interface PresidentApprovalChartProps {
  presidentCareer: PresidentCareerState;
  compact?: boolean;
}

type RangeMode = 'season' | 'all';

interface EnrichedPoint extends PresidentApprovalPoint {
  prevPop?: number;
  prevFan?: number;
  prevBoard?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: EnrichedPoint }>;
  showPopularity: boolean;
  showFan: boolean;
  showBoard: boolean;
}

const ApprovalTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  showPopularity,
  showFan,
  showBoard,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  const renderDelta = (cur: number, prev?: number) => {
    if (prev === undefined) return null;
    const diff = cur - prev;
    if (diff === 0) return <span className="text-slate-500 text-[10px]">(=)</span>;
    return (
      <span
        className={`text-[10px] font-bold ${
          diff > 0 ? 'text-emerald-400' : 'text-rose-400'
        }`}
      >
        ({diff > 0 ? '+' : ''}
        {diff}%)
      </span>
    );
  };

  return (
    <div className="rounded-xl bg-[#050908] border border-white/15 px-3.5 py-3 shadow-xl text-xs space-y-2 min-w-[205px]">
      <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
        <span className="font-display font-extrabold text-white">{pt.monthLabel}</span>
        <span className="text-[10px] font-mono-tabular text-slate-400">
          Temporada {pt.seasonYear}
        </span>
      </div>

      <div className="space-y-1 font-mono-tabular">
        {showPopularity && (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 font-sans text-slate-300">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Popularidade Pres.
            </span>
            <span className="font-extrabold text-amber-300 flex items-center gap-1">
              {pt.presidentPopularity}%
              {renderDelta(pt.presidentPopularity, pt.prevPop)}
            </span>
          </div>
        )}
        {showFan && (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 font-sans text-slate-300">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              Aprovação Torcida
            </span>
            <span className="font-extrabold text-sky-300 flex items-center gap-1">
              {pt.fanApproval}%
              {renderDelta(pt.fanApproval, pt.prevFan)}
            </span>
          </div>
        )}
        {showBoard && (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 font-sans text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Apoio Conselho
            </span>
            <span className="font-extrabold text-emerald-300 flex items-center gap-1">
              {pt.boardApproval}%
              {renderDelta(pt.boardApproval, pt.prevBoard)}
            </span>
          </div>
        )}
      </div>

      {pt.note && (
        <div className="pt-1 border-t border-white/10 text-[10px] text-slate-400 leading-snug max-w-[230px]">
          {pt.note}
        </div>
      )}
    </div>
  );
};

export const PresidentApprovalChart: React.FC<PresidentApprovalChartProps> = ({
  presidentCareer,
  compact = false,
}) => {
  const [range, setRange] = useState<RangeMode>('season');
  const [showPopularity, setShowPopularity] = useState(true);
  const [showFan, setShowFan] = useState(true);
  const [showBoard, setShowBoard] = useState(false);

  const rawPoints = useMemo(() => ensureApprovalHistory(presidentCareer), [presidentCareer]);

  const filteredPoints: EnrichedPoint[] = useMemo(() => {
    const base =
      range === 'season'
        ? rawPoints.filter((p) => p.seasonYear === presidentCareer.seasonYear)
        : rawPoints;
    const list = base.length > 0 ? base : rawPoints;
    return list.map((pt, i) => ({
      ...pt,
      prevPop: i > 0 ? list[i - 1].presidentPopularity : undefined,
      prevFan: i > 0 ? list[i - 1].fanApproval : undefined,
      prevBoard: i > 0 ? list[i - 1].boardApproval : undefined,
    }));
  }, [rawPoints, range, presidentCareer.seasonYear]);

  const currentPop = computePresidentPopularity(presidentCareer);
  const firstPoint = filteredPoints[0];
  const popDelta = firstPoint ? currentPop - firstPoint.presidentPopularity : 0;
  const fanDelta = firstPoint ? presidentCareer.fanApproval - firstPoint.fanApproval : 0;
  const peakFan = Math.max(...filteredPoints.map((p) => p.fanApproval));
  const avgPop = Math.round(
    filteredPoints.reduce((acc, p) => acc + p.presidentPopularity, 0) /
      Math.max(1, filteredPoints.length)
  );

  const activeTarget =
    presidentCareer.activeAgreement && presidentCareer.activeAgreement.status === 'active'
      ? presidentCareer.activeAgreement.popularityTarget
      : null;

  const hasMultipleSeasons = useMemo(
    () => new Set(rawPoints.map((p) => p.seasonYear)).size > 1,
    [rawPoints]
  );

  const renderTrendIcon = (delta: number) => {
    if (delta > 0) return <TrendingUp className="w-3 h-3 text-emerald-400" />;
    if (delta < 0) return <TrendingDown className="w-3 h-3 text-rose-400" />;
    return <Minus className="w-3 h-3 text-slate-400" />;
  };

  return (
    <div className="rounded-2xl bg-[#0a1410] border border-white/10 p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            Termômetro Político · {range === 'season' ? `Temporada ${presidentCareer.seasonYear}` : 'Todo o Mandato'}
          </div>
          <h3 className="font-display font-extrabold text-lg sm:text-xl text-white mt-0.5">
            Evolução da Popularidade & Aprovação da Torcida
          </h3>
        </div>

        {/* Range Switch */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#060b09] border border-white/10 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setRange('season')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              range === 'season'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Temporada
          </button>
          <button
            type="button"
            onClick={() => setRange('all')}
            disabled={!hasMultipleSeasons && rawPoints.length <= 1}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors disabled:opacity-45 ${
              range === 'all'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Mandato
          </button>
        </div>
      </div>

      {/* Mini KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#060b09] border border-white/10 px-3 py-2">
          <div className="text-[10px] text-slate-400">Popularidade Pres.</div>
          <div className="flex items-center justify-between mt-0.5">
            <span className="font-mono-tabular font-extrabold text-base text-amber-300">
              {currentPop}%
            </span>
            <span
              className={`flex items-center gap-0.5 font-mono-tabular text-[11px] font-bold ${
                popDelta > 0
                  ? 'text-emerald-400'
                  : popDelta < 0
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {renderTrendIcon(popDelta)}
              {popDelta > 0 ? `+${popDelta}` : popDelta}%
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#060b09] border border-white/10 px-3 py-2">
          <div className="text-[10px] text-slate-400">Aprovação Torcida</div>
          <div className="flex items-center justify-between mt-0.5">
            <span className="font-mono-tabular font-extrabold text-base text-sky-300">
              {presidentCareer.fanApproval}%
            </span>
            <span
              className={`flex items-center gap-0.5 font-mono-tabular text-[11px] font-bold ${
                fanDelta > 0
                  ? 'text-emerald-400'
                  : fanDelta < 0
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {renderTrendIcon(fanDelta)}
              {fanDelta > 0 ? `+${fanDelta}` : fanDelta}%
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#060b09] border border-white/10 px-3 py-2">
          <div className="text-[10px] text-slate-400">Pico da Torcida</div>
          <div className="font-mono-tabular font-extrabold text-base text-emerald-300 mt-0.5">
            {peakFan}%
          </div>
        </div>

        <div className="rounded-xl bg-[#060b09] border border-white/10 px-3 py-2">
          <div className="text-[10px] text-slate-400">Média Popularidade</div>
          <div className="font-mono-tabular font-extrabold text-base text-white mt-0.5">
            {avgPop}%
          </div>
        </div>
      </div>

      {/* Series Toggle Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPopularity((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold cursor-pointer transition-colors ${
              showPopularity
                ? 'bg-amber-400/15 border-amber-400/60 text-amber-200'
                : 'bg-[#060b09] border-white/10 text-slate-500'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Popularidade do Presidente
          </button>
          <button
            type="button"
            onClick={() => setShowFan((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold cursor-pointer transition-colors ${
              showFan
                ? 'bg-sky-400/15 border-sky-400/60 text-sky-200'
                : 'bg-[#060b09] border-white/10 text-slate-500'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            Aprovação da Torcida
          </button>
          <button
            type="button"
            onClick={() => setShowBoard((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-bold cursor-pointer transition-colors ${
              showBoard
                ? 'bg-emerald-400/15 border-emerald-400/60 text-emerald-200'
                : 'bg-[#060b09] border-white/10 text-slate-500'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Apoio do Conselho
          </button>
        </div>

        {activeTarget !== null && (
          <span className="inline-flex items-center gap-1 text-sky-300 font-mono-tabular font-bold">
            <Target className="w-3.5 h-3.5" />
            Meta do Conselho: {activeTarget}%
          </span>
        )}
      </div>

      {/* Recharts Interactive Area Chart */}
      <div className={compact ? 'h-[210px] w-full' : 'h-[260px] w-full'}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={filteredPoints} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="presPopGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#fbbf24" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="fanAppGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.36} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="boardAppGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#34d399" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#34d399" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="rgba(255,255,255,0.07)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              tickFormatter={(v) => `${v}%`}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              content={
                <ApprovalTooltip
                  showPopularity={showPopularity}
                  showFan={showFan}
                  showBoard={showBoard}
                />
              }
              cursor={{ stroke: 'rgba(255,255,255,0.22)', strokeDasharray: '4 4' }}
            />

            {activeTarget !== null && (
              <ReferenceLine
                y={activeTarget}
                stroke="#38bdf8"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                label={{
                  value: `Meta ${activeTarget}%`,
                  position: 'insideTopRight',
                  fill: '#7dd3fc',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
            )}

            {showPopularity && (
              <Area
                type="monotone"
                dataKey="presidentPopularity"
                name="Popularidade do Presidente"
                stroke="#fbbf24"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#presPopGrad)"
                dot={{ r: 3.5, fill: '#fbbf24', stroke: '#050908', strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: '#fde68a', stroke: '#fbbf24', strokeWidth: 2 }}
              />
            )}

            {showFan && (
              <Area
                type="monotone"
                dataKey="fanApproval"
                name="Aprovação da Torcida"
                stroke="#38bdf8"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#fanAppGrad)"
                dot={{ r: 3.5, fill: '#38bdf8', stroke: '#050908', strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: '#bae6fd', stroke: '#38bdf8', strokeWidth: 2 }}
              />
            )}

            {showBoard && (
              <Area
                type="monotone"
                dataKey="boardApproval"
                name="Apoio do Conselho"
                stroke="#34d399"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#boardAppGrad)"
                dot={{ r: 3, fill: '#34d399', stroke: '#050908', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#a7f3d0', stroke: '#34d399', strokeWidth: 2 }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {filteredPoints.length === 1 && (
        <p className="text-[11px] text-slate-400 text-center">
          Avance os meses da temporada ou tome decisões executivas para traçar a curva completa de evolução.
        </p>
      )}
    </div>
  );
};

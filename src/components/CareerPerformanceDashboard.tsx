import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Flame,
  LineChart as LineChartIcon,
  Shield,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  EnrichedCareerMatchPoint,
  buildDerivedCareerTrends,
} from '../data/careerUtils';
import { CareerState, Club, Competition } from '../types/football';
import { ClubCrest } from './ClubCrest';

interface CareerPerformanceDashboardProps {
  career: CareerState;
  activeClub: Club;
  activeComp: Competition | null;
  onGoToSeason: () => void;
}

type WindowFilter = 'all' | 'last10' | 'current_season';
type PhaseFilter = 'all' | 'estadual' | 'nacional';
type SeasonChartMode = 'results' | 'goals';

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

const MatchTrendTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload as Partial<EnrichedCareerMatchPoint> | undefined;
  return (
    <div className="rounded-lg bg-[#080e11]/95 border border-white/15 px-3 py-2.5 shadow-2xl text-xs space-y-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1">
        <span className="font-bold text-white">{label}</span>
        {row?.result && (
          <span
            className={`px-1.5 py-0.5 rounded font-mono-tabular font-bold text-[10px] ${
              row.result === 'V'
                ? 'bg-emerald-500/20 text-emerald-300'
                : row.result === 'E'
                ? 'bg-amber-400/20 text-amber-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {row.result} · {row.isHome ? 'Casa' : 'Fora'} vs {row.opponentShort}
          </span>
        )}
      </div>
      {row?.competitionName && (
        <div className="text-[10px] text-slate-400">
          {row.competitionName} {row.seasonYear}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey}-${idx}`} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color ?? '#10b981' }}
              />
              {entry.name}
            </span>
            <span className="font-mono-tabular font-bold text-white">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const SeasonTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload as
    | {
        competitionName?: string;
        seasonYear?: number;
        finishPos?: number;
        points?: number;
        avgTeamRating?: number;
        winRatePct?: number;
      }
    | undefined;
  return (
    <div className="rounded-lg bg-[#080e11]/95 border border-white/15 px-3 py-2.5 shadow-2xl text-xs space-y-1.5 min-w-[185px]">
      <div className="border-b border-white/10 pb-1">
        <div className="font-bold text-white">
          {row?.competitionName ?? label} ({row?.seasonYear})
        </div>
        <div className="text-[10px] text-slate-400">
          {row?.finishPos}º lugar · {row?.points} pts · Aproveitamento {row?.winRatePct}%
        </div>
      </div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey}-${idx}`} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color ?? '#10b981' }}
              />
              {entry.name}
            </span>
            <span className="font-mono-tabular font-bold text-white">{entry.value}</span>
          </div>
        ))}
      </div>
      {row?.avgTeamRating !== undefined && (
        <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Nota Média da Fase</span>
          <span className="font-mono-tabular font-bold text-sky-300">
            {row.avgTeamRating.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
};

const SquadTooltip: React.FC<{
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload as
    | {
        fullName?: string;
        position?: string;
        goals?: number;
        assists?: number;
        avgRating?: number;
        matches?: number;
        rating?: number;
      }
    | undefined;
  if (!row) return null;
  return (
    <div className="rounded-lg bg-[#080e11]/95 border border-white/15 px-3 py-2.5 shadow-2xl text-xs space-y-1 min-w-[175px]">
      <div className="font-bold text-white">
        {row.fullName} <span className="text-emerald-400">({row.position})</span>
      </div>
      <div className="text-[10px] text-slate-400">
        OVR {row.rating} · {row.matches} jogos na temporada
      </div>
      <div className="pt-1 border-t border-white/10 grid grid-cols-3 gap-2 text-[11px] font-mono-tabular">
        <div>
          <span className="text-slate-400 block text-[9px]">GOLS</span>
          <span className="text-emerald-400 font-bold">{row.goals}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[9px]">ASSIST</span>
          <span className="text-amber-300 font-bold">{row.assists}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[9px]">NOTA</span>
          <span className="text-sky-300 font-bold">{(row.avgRating ?? 6.5).toFixed(1)}</span>
        </div>
      </div>
    </div>
  );
};

export const CareerPerformanceDashboard: React.FC<CareerPerformanceDashboardProps> = ({
  career,
  activeClub,
  activeComp,
  onGoToSeason,
}) => {
  const [windowFilter, setWindowFilter] = useState<WindowFilter>('all');
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all');
  const [seasonChartMode, setSeasonChartMode] = useState<SeasonChartMode>('results');

  const derived = useMemo(
    () => buildDerivedCareerTrends(career, activeComp),
    [career, activeComp]
  );

  const filteredMatches = useMemo(() => {
    let list = derived.matches;
    if (phaseFilter !== 'all') {
      list = list.filter((m) => m.phase === phaseFilter);
    }
    if (windowFilter === 'current_season') {
      list = list.filter((m) => m.seasonYear === career.seasonYear);
    } else if (windowFilter === 'last10') {
      list = list.slice(-10);
    }
    return list;
  }, [derived.matches, phaseFilter, windowFilter, career.seasonYear]);

  const filteredSeasons = useMemo(() => {
    if (phaseFilter === 'all') return derived.seasons;
    return derived.seasons.filter((s) => s.phase === phaseFilter);
  }, [derived.seasons, phaseFilter]);

  const kpis = useMemo(() => {
    const count = filteredMatches.length;
    if (count === 0) {
      return {
        count: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        avgGf: 0,
        avgGa: 0,
        avgRating: 0,
        peakRating: 0,
        ratingDelta: 0,
        cleanSheets: 0,
        winRatePct: 0,
        goalDiff: 0,
      };
    }
    const wins = filteredMatches.filter((m) => m.result === 'V').length;
    const draws = filteredMatches.filter((m) => m.result === 'E').length;
    const losses = filteredMatches.filter((m) => m.result === 'D').length;
    const goalsFor = filteredMatches.reduce((a, m) => a + m.goalsFor, 0);
    const goalsAgainst = filteredMatches.reduce((a, m) => a + m.goalsAgainst, 0);
    const avgRating =
      Math.round((filteredMatches.reduce((a, m) => a + m.avgRating, 0) / count) * 100) / 100;
    const peakRating = Math.max(...filteredMatches.map((m) => m.avgRating));
    const cleanSheets = filteredMatches.filter((m) => m.goalsAgainst === 0).length;

    const split = Math.max(1, Math.floor(count / 2));
    const firstHalfAvg =
      filteredMatches.slice(0, split).reduce((a, m) => a + m.avgRating, 0) / split;
    const secondHalf = filteredMatches.slice(-split);
    const secondHalfAvg =
      secondHalf.reduce((a, m) => a + m.avgRating, 0) / Math.max(1, secondHalf.length);
    const ratingDelta = count >= 2 ? Math.round((secondHalfAvg - firstHalfAvg) * 100) / 100 : 0;

    return {
      count,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      avgGf: Math.round((goalsFor / count) * 100) / 100,
      avgGa: Math.round((goalsAgainst / count) * 100) / 100,
      avgRating,
      peakRating,
      ratingDelta,
      cleanSheets,
      winRatePct: Math.round(((wins * 3 + draws) / (count * 3)) * 100),
      goalDiff: goalsFor - goalsAgainst,
    };
  }, [filteredMatches]);

  const squadContributors = useMemo(() => {
    return [...career.squad]
      .sort((a, b) => {
        const aContrib = (a.seasonStats?.goals ?? 0) * 2 + (a.seasonStats?.assists ?? 0);
        const bContrib = (b.seasonStats?.goals ?? 0) * 2 + (b.seasonStats?.assists ?? 0);
        const aRating = a.seasonStats?.avgRating ?? 6.5;
        const bRating = b.seasonStats?.avgRating ?? 6.5;
        return bContrib - aContrib || bRating - aRating || b.rating - a.rating;
      })
      .slice(0, 8)
      .map((p) => ({
        shortName: p.name.split(' ').slice(-1)[0],
        fullName: p.name,
        position: p.position,
        goals: p.seasonStats?.goals ?? 0,
        assists: p.seasonStats?.assists ?? 0,
        careerGoals: p.careerStats?.goals ?? 0,
        avgRating: p.seasonStats?.avgRating ?? 6.5,
        matches: p.seasonStats?.matches ?? 0,
        rating: p.rating,
      }));
  }, [career.squad]);

  return (
    <div className="space-y-6">
      {/* Header + Filters */}
      <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ClubCrest club={activeClub} size={46} />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Central de Performance Histórica · {activeClub.shortName}
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Tendências da Carreira &amp; Evolução Tática
            </h2>
            <p className="text-xs text-slate-400">
              Acompanhe a média de gols, notas do elenco e rendimento acumulado ao longo das temporadas.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-[#080e11] border border-white/10 rounded-lg p-1 gap-1">
            {(
              [
                ['all', 'Toda a Carreira'],
                ['last10', 'Últimos 10 Jogos'],
                ['current_season', `Temporada ${career.seasonYear}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setWindowFilter(id)}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                  windowFilter === id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex bg-[#080e11] border border-white/10 rounded-lg p-1 gap-1">
            {(
              [
                ['all', 'Todas Fases'],
                ['estadual', 'Estaduais'],
                ['nacional', 'Nacional'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setPhaseFilter(id)}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                  phaseFilter === id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-bold">
            <span>Jogos na Série</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-tabular font-extrabold text-2xl text-white mt-1.5">
            {kpis.count}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono-tabular">
            <span className="text-emerald-400">{kpis.wins}V</span> ·{' '}
            <span className="text-amber-300">{kpis.draws}E</span> ·{' '}
            <span className="text-rose-400">{kpis.losses}D</span>
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-bold">
            <span>Ataque (Gols / Jogo)</span>
            <Flame className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-tabular font-extrabold text-2xl text-emerald-400 mt-1.5">
            {kpis.avgGf.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Total marcado: <strong className="text-white font-mono-tabular">{kpis.goalsFor}</strong> gols
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-bold">
            <span>Defesa (Sofridos / J)</span>
            <Shield className="w-4 h-4 text-rose-400" />
          </div>
          <div className="font-mono-tabular font-extrabold text-2xl text-rose-400 mt-1.5">
            {kpis.avgGa.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            <strong className="text-white font-mono-tabular">{kpis.cleanSheets}</strong> jogo(s) sem sofrer gol
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-bold">
            <span>Nota Média do Clube</span>
            <TrendingUp className="w-4 h-4 text-sky-400" />
          </div>
          <div className="font-mono-tabular font-extrabold text-2xl text-sky-300 mt-1.5">
            {kpis.count > 0 ? kpis.avgRating.toFixed(2) : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Pico: <strong className="text-white font-mono-tabular">{kpis.peakRating.toFixed(2)}</strong>
            {kpis.count >= 2 && (
              <span
                className={`ml-2 font-mono-tabular font-bold ${
                  kpis.ratingDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {kpis.ratingDelta >= 0 ? '+' : ''}
                {kpis.ratingDelta.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-bold">
            <span>Aproveitamento</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono-tabular font-extrabold text-2xl text-amber-400 mt-1.5">
            {kpis.winRatePct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Saldo:{' '}
            <strong
              className={`font-mono-tabular ${
                kpis.goalDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {kpis.goalDiff >= 0 ? '+' : ''}
              {kpis.goalDiff}
            </strong>{' '}
            · {career.trophies.length} título(s)
          </div>
        </div>
      </div>

      {filteredMatches.length === 0 ? (
        <div className="bg-[#0d1519] border border-white/10 rounded-xl p-8 text-center space-y-3">
          <LineChartIcon className="w-10 h-10 text-emerald-400 mx-auto" />
          <h3 className="font-display font-bold text-xl text-white">
            Ainda não há partidas registradas neste recorte
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Dispute ou simule rodadas na aba Temporada &amp; Jogos para alimentar os gráficos de
            tendência de gols, notas médias e histórico entre temporadas.
          </p>
          <button
            onClick={onGoToSeason}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Ir para Temporada &amp; Jogos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Chart 1: Goal Scoring & Conceding Trends */}
          <div className="lg:col-span-6 bg-[#0d1519] border border-white/10 rounded-xl p-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  Tendência de Gols por Partida
                </h3>
                <p className="text-[11px] text-slate-400">
                  Gols marcados, gols sofridos e média móvel ofensiva (últimos 4 jogos)
                </p>
              </div>
              <span className="text-[11px] font-mono-tabular text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded">
                GP {kpis.goalsFor} : {kpis.goalsAgainst} GC
              </span>
            </div>

            <div className="w-full h-[270px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={filteredMatches}
                  margin={{ top: 10, right: 12, left: -18, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="goalsForGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.42} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="goalsAgainstGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<MatchTrendTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <Area
                    type="monotone"
                    dataKey="goalsFor"
                    name="Gols Pró"
                    stroke="#10b981"
                    strokeWidth={2.2}
                    fill="url(#goalsForGrad)"
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="goalsAgainst"
                    name="Gols Sofridos"
                    stroke="#f43f5e"
                    strokeWidth={1.8}
                    fill="url(#goalsAgainstGrad)"
                  />
                  <Line
                    type="monotone"
                    dataKey="rollingGoalsFor"
                    name="Média Móvel GP"
                    stroke="#fbbf24"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Average Club Ratings Evolution */}
          <div className="lg:col-span-6 bg-[#0d1519] border border-white/10 rounded-xl p-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <LineChartIcon className="w-4 h-4 text-sky-400" />
                  Evolução da Nota Média do Clube
                </h3>
                <p className="text-[11px] text-slate-400">
                  Desempenho coletivo por partida comparado à média acumulada da carreira
                </p>
              </div>
              <span className="text-[11px] font-mono-tabular text-sky-300 bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 rounded">
                Média {kpis.avgRating.toFixed(2)}
              </span>
            </div>

            <div className="w-full h-[270px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={filteredMatches}
                  margin={{ top: 10, right: 14, left: -16, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    domain={[5.5, 9.0]}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<MatchTrendTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <ReferenceLine
                    y={7.0}
                    stroke="#fbbf24"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Meta 7.0',
                      position: 'insideTopRight',
                      fill: '#fbbf24',
                      fontSize: 10,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgRating"
                    name="Nota da Partida"
                    stroke="#38bdf8"
                    strokeWidth={2.4}
                    dot={{ r: 3, fill: '#38bdf8' }}
                    activeDot={{ r: 5.5, fill: '#fff', stroke: '#38bdf8', strokeWidth: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rollingRating"
                    name="Média Acumulada"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Season & Competition Breakdown */}
          <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  Histórico por Competição &amp; Temporada
                </h3>
                <p className="text-[11px] text-slate-400">
                  Comparativo entre fases estaduais, nacionais e viradas de temporada
                </p>
              </div>
              <div className="flex bg-[#080e11] border border-white/10 rounded-lg p-1 gap-1">
                <button
                  onClick={() => setSeasonChartMode('results')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    seasonChartMode === 'results'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  Vitórias / Empates / Derrotas
                </button>
                <button
                  onClick={() => setSeasonChartMode('goals')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    seasonChartMode === 'goals'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300'
                  }`}
                >
                  Gols Pró vs Contra
                </button>
              </div>
            </div>

            <div className="w-full h-[250px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={filteredSeasons}
                  margin={{ top: 10, right: 12, left: -18, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<SeasonTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  {seasonChartMode === 'results' ? (
                    <>
                      <Bar dataKey="won" name="Vitórias" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="drawn" name="Empates" fill="#fbbf24" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="lost" name="Derrotas" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </>
                  ) : (
                    <>
                      <Bar
                        dataKey="goalsFor"
                        name="Gols Pró"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="goalsAgainst"
                        name="Gols Sofridos"
                        fill="#f43f5e"
                        radius={[4, 4, 0, 0]}
                      />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {filteredSeasons.length > 0 && (
              <div className="overflow-x-auto border-t border-white/10 pt-3">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="py-1.5 text-left">Temporada / Torneio</th>
                      <th className="py-1.5 text-right">Pos</th>
                      <th className="py-1.5 text-right">Pts</th>
                      <th className="py-1.5 text-right">GP:GC</th>
                      <th className="py-1.5 text-right">Nota</th>
                      <th className="py-1.5 text-right">Artilheiro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSeasons.map((s) => (
                      <tr key={s.id} className="border-b border-white/5 text-slate-200">
                        <td className="py-1.5 font-semibold">
                          <span className="text-white">{s.seasonYear}</span> · {s.competitionName}
                          {s.isCurrent && (
                            <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">
                              (Atual)
                            </span>
                          )}
                          {s.trophyWon && (
                            <Award className="w-3.5 h-3.5 text-amber-400 inline ml-1" />
                          )}
                        </td>
                        <td className="py-1.5 text-right font-mono-tabular font-bold text-amber-300">
                          {s.finishPos}º
                        </td>
                        <td className="py-1.5 text-right font-mono-tabular font-bold text-white">
                          {s.points}
                        </td>
                        <td className="py-1.5 text-right font-mono-tabular">
                          {s.goalsFor}:{s.goalsAgainst}
                        </td>
                        <td className="py-1.5 text-right font-mono-tabular text-sky-300">
                          {s.avgTeamRating.toFixed(2)}
                        </td>
                        <td className="py-1.5 text-right text-slate-300">
                          {s.topScorerName
                            ? `${s.topScorerName.split(' ').slice(-1)[0]} (${s.topScorerGoals ?? 0})`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Chart 4: Top Squad Performers */}
          <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 min-w-0 space-y-4">
            <div>
              <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                Protagonistas do Elenco
              </h3>
              <p className="text-[11px] text-slate-400">
                Participações em gol (G + A) e nota média individual na temporada atual
              </p>
            </div>

            <div className="w-full h-[250px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={squadContributors}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={78}
                    tick={{ fill: '#e2e8f0', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<SquadTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                  <Bar
                    dataKey="goals"
                    name="Gols"
                    stackId="contrib"
                    fill="#10b981"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="assists"
                    name="Assistências"
                    stackId="contrib"
                    fill="#fbbf24"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Compact Rating Leaders Strip */}
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Melhores Notas Médias do Elenco
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[...squadContributors]
                  .sort((a, b) => b.avgRating - a.avgRating)
                  .slice(0, 4)
                  .map((p) => (
                    <div
                      key={p.fullName}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/8 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{p.shortName}</div>
                        <div className="text-[10px] text-slate-400">
                          {p.position} · {p.matches}J
                        </div>
                      </div>
                      <span className="font-mono-tabular font-extrabold text-sky-300 ml-2">
                        {p.avgRating.toFixed(1)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Award,
  Flame,
  Globe,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import { CLUBS_BY_ID } from '../data/brazilianFootball';
import {
  buildAllActiveCompetitionsLeaders,
  combineLeaderScopes,
  LeaderCategoryFilter,
  LeaderFormatFilter,
  PlayerLeaderEntry,
} from '../data/seasonLeadersUtils';
import {
  CareerState,
  CompetitionCategory,
  CompetitionSeasonState,
  PlayerCareerState,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

export type LeadersMetric = 'goals' | 'assists' | 'contributions';
export type LeadersSortMode = 'total' | 'average';

interface SeasonLeadersPanelProps {
  seasonStates: Record<string, CompetitionSeasonState>;
  career?: CareerState | null;
  playerCareer?: PlayerCareerState | null;
  initialScopeId?: string; // 'all' | 'competition:<id>' | 'career:<id>' | 'player_career:<id>'
  initialCategoryFilter?: LeaderCategoryFilter;
  compact?: boolean;
  onSelectClub?: (clubId: string) => void;
}

const CATEGORY_TABS: Array<{
  id: LeaderCategoryFilter;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
  activeCls: string;
  badgeCls: string;
}> = [
  {
    id: 'all',
    label: 'Todas',
    shortLabel: 'Todas',
    Icon: Layers,
    activeCls: 'bg-white text-slate-950 border-white',
    badgeCls: 'bg-slate-900/20 text-slate-950',
  },
  {
    id: 'estadual',
    label: 'Estaduais',
    shortLabel: 'Estaduais',
    Icon: MapPin,
    activeCls: 'bg-emerald-400 text-slate-950 border-emerald-300',
    badgeCls: 'bg-emerald-950/25 text-emerald-950',
  },
  {
    id: 'brasileirao',
    label: 'Brasileirão',
    shortLabel: 'Brasileirão',
    Icon: Shield,
    activeCls: 'bg-amber-400 text-slate-950 border-amber-300',
    badgeCls: 'bg-amber-950/25 text-amber-950',
  },
  {
    id: 'internacional',
    label: 'Copas Internacionais',
    shortLabel: 'Internacionais',
    Icon: Globe,
    activeCls: 'bg-sky-400 text-slate-950 border-sky-300',
    badgeCls: 'bg-sky-950/25 text-sky-950',
  },
];

const POSITION_GROUPS: Array<{ id: 'ALL' | 'ATA' | 'MEI' | 'DEF'; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'ATA', label: 'Ataque' },
  { id: 'MEI', label: 'Meio' },
  { id: 'DEF', label: 'Defesa' },
];

const FORMAT_OPTIONS: Array<{ id: LeaderFormatFilter; label: string }> = [
  { id: 'all', label: 'Todos os formatos' },
  { id: 'league', label: 'Pontos Corridos' },
  { id: 'knockout', label: 'Mata-Mata' },
];

const MIN_MATCHES_OPTIONS = [1, 2, 3, 5];

function matchesPositionGroup(pos: string, group: 'ALL' | 'ATA' | 'MEI' | 'DEF'): boolean {
  if (group === 'ALL') return true;
  if (group === 'ATA') return pos === 'ATA';
  if (group === 'MEI') return pos === 'MEI' || pos === 'VOL';
  return pos === 'ZAG' || pos === 'LD' || pos === 'LE' || pos === 'GOL';
}

function getCategoryTagStyle(cat: CompetitionCategory): { label: string; cls: string } {
  if (cat === 'estadual') {
    return { label: 'EST', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/25' };
  }
  if (cat === 'internacional') {
    return { label: 'INT', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/25' };
  }
  return { label: 'BR', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/25' };
}

function getCategoryLabel(cat: LeaderCategoryFilter): string {
  if (cat === 'estadual') return 'Estaduais';
  if (cat === 'brasileirao') return 'Brasileirão';
  if (cat === 'internacional') return 'Copas Internacionais';
  return 'Todas as Competições';
}

export const SeasonLeadersPanel: React.FC<SeasonLeadersPanelProps> = ({
  seasonStates,
  career = null,
  playerCareer = null,
  initialScopeId = 'all',
  initialCategoryFilter = 'all',
  compact = false,
  onSelectClub,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<LeaderCategoryFilter>(initialCategoryFilter);
  const [scopeId, setScopeId] = useState<string>(initialScopeId);
  const [formatFilter, setFormatFilter] = useState<LeaderFormatFilter>('all');
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [metric, setMetric] = useState<LeadersMetric>('goals');
  const [sortMode, setSortMode] = useState<LeadersSortMode>('total');
  const [posFilter, setPosFilter] = useState<'ALL' | 'ATA' | 'MEI' | 'DEF'>('ALL');
  const [minMatches, setMinMatches] = useState<number>(1);
  const [onlyUserClub, setOnlyUserClub] = useState<boolean>(false);
  const [onlyRealStats, setOnlyRealStats] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [search, setSearch] = useState('');

  const bundle = useMemo(
    () =>
      buildAllActiveCompetitionsLeaders({
        seasonStates,
        career,
        playerCareer,
      }),
    [seasonStates, career, playerCareer]
  );

  // Scopes matching the selected category (for the dropdown & state list)
  const categoryScopes = useMemo(() => {
    if (compact || categoryFilter === 'all') return bundle.scopes;
    return bundle.scopes.filter((s) => s.filterCategory === categoryFilter);
  }, [bundle.scopes, categoryFilter, compact]);

  // Available Brazilian state codes among loaded estadual scopes
  const availableStates = useMemo(() => {
    const map = new Map<string, string>();
    for (const sc of bundle.scopes) {
      if (sc.filterCategory === 'estadual' && sc.stateCode) {
        map.set(sc.stateCode, sc.stateName ?? sc.stateCode);
      }
    }
    return Array.from(map.entries())
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [bundle.scopes]);

  // Apply category + format + state filters across scopes
  const filteredScopes = useMemo(() => {
    if (compact) return bundle.scopes;
    return categoryScopes.filter((sc) => {
      if (formatFilter !== 'all' && sc.format !== formatFilter) return false;
      if (categoryFilter === 'estadual' && stateFilter !== 'ALL' && sc.stateCode !== stateFilter) {
        return false;
      }
      return true;
    });
  }, [compact, bundle.scopes, categoryScopes, formatFilter, categoryFilter, stateFilter]);

  const activeScope = useMemo(
    () => filteredScopes.find((s) => s.id === scopeId) ?? null,
    [filteredScopes, scopeId]
  );

  const aggregatedFiltered = useMemo(() => {
    if (activeScope) {
      return {
        entries: activeScope.entries,
        totalGoals: activeScope.totalGoals,
        totalPlayedMatches: activeScope.playedMatches,
        activeCompetitionCount: activeScope.playedMatches > 0 ? 1 : 0,
      };
    }
    return combineLeaderScopes(filteredScopes);
  }, [activeScope, filteredScopes]);

  const rawEntries: PlayerLeaderEntry[] = aggregatedFiltered.entries;

  const getMetricValue = (entry: PlayerLeaderEntry) =>
    metric === 'assists' ? entry.assists : metric === 'contributions' ? entry.contributions : entry.goals;

  const getMetricAverage = (entry: PlayerLeaderEntry) =>
    metric === 'assists'
      ? entry.assistsPerMatch
      : metric === 'contributions'
      ? entry.contributions / Math.max(1, entry.matches)
      : entry.goalsPerMatch;

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rawEntries.filter((e) => {
      if (!matchesPositionGroup(e.position, posFilter)) return false;
      if (e.matches < minMatches) return false;
      if (onlyUserClub && !e.isUserClub) return false;
      if (onlyRealStats && !e.isRealStat) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.clubName.toLowerCase().includes(q) ||
        e.clubShortName.toLowerCase().includes(q) ||
        e.competitionShortName.toLowerCase().includes(q) ||
        (e.competitionBadges ?? []).some((b) => b.toLowerCase().includes(q))
      );
    });
    return filtered.sort((a, b) => {
      if (sortMode === 'average') {
        const diffAvg = getMetricAverage(b) - getMetricAverage(a);
        if (Math.abs(diffAvg) > 0.0001) return diffAvg;
      }
      if (metric === 'assists') {
        return b.assists - a.assists || b.goals - a.goals || b.contributions - a.contributions;
      }
      if (metric === 'contributions') {
        return b.contributions - a.contributions || b.goals - a.goals || b.assists - a.assists;
      }
      return b.goals - a.goals || b.assists - a.assists || b.contributions - a.contributions;
    });
  }, [rawEntries, metric, sortMode, posFilter, minMatches, onlyUserClub, onlyRealStats, search]);

  const topScorerOverall = useMemo(() => {
    return [...rawEntries].sort((a, b) => b.goals - a.goals || b.assists - a.assists)[0] ?? null;
  }, [rawEntries]);

  const topAssisterOverall = useMemo(() => {
    return [...rawEntries].sort((a, b) => b.assists - a.assists || b.goals - a.goals)[0] ?? null;
  }, [rawEntries]);

  const activeAdvancedFilterCount =
    (formatFilter !== 'all' ? 1 : 0) +
    (categoryFilter === 'estadual' && stateFilter !== 'ALL' ? 1 : 0) +
    (minMatches > 1 ? 1 : 0) +
    (onlyUserClub ? 1 : 0) +
    (onlyRealStats ? 1 : 0) +
    (sortMode !== 'total' ? 1 : 0);

  const hasAnyFilter =
    categoryFilter !== 'all' ||
    scopeId !== initialScopeId ||
    posFilter !== 'ALL' ||
    search.trim().length > 0 ||
    activeAdvancedFilterCount > 0;

  const handleSelectCategory = (nextCat: LeaderCategoryFilter) => {
    setCategoryFilter(nextCat);
    setScopeId('all');
    if (nextCat !== 'estadual') {
      setStateFilter('ALL');
    }
  };

  const handleResetFilters = () => {
    setCategoryFilter('all');
    setScopeId(compact ? initialScopeId : 'all');
    setFormatFilter('all');
    setStateFilter('ALL');
    setPosFilter('ALL');
    setMinMatches(1);
    setOnlyUserClub(false);
    setOnlyRealStats(false);
    setSortMode('total');
    setSearch('');
  };

  const metricLabel =
    metric === 'assists' ? 'Assistências' : metric === 'contributions' ? 'G+A' : 'Gols';
  const maxMetricVal = Math.max(1, sortedAndFiltered[0] ? getMetricValue(sortedAndFiltered[0]) : 1);
  const podium = sortedAndFiltered.slice(0, 3);
  const tableRows = sortedAndFiltered.slice(0, compact ? 15 : 40);

  const displayedTotalGoals = aggregatedFiltered.totalGoals;
  const displayedPlayedMatches = aggregatedFiltered.totalPlayedMatches;
  const displayedScopeCount = activeScope ? 1 : filteredScopes.length;

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Summary KPI Strip */}
      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#0d1519] border border-white/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span className="truncate">
                {categoryFilter === 'all' ? 'Gols na Temporada' : `Gols · ${getCategoryLabel(categoryFilter)}`}
              </span>
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
            <div className="font-display font-extrabold text-3xl text-white mt-1.5 font-mono-tabular">
              {displayedTotalGoals}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Em {displayedPlayedMatches} partidas disputadas
            </div>
          </div>

          <div className="rounded-xl bg-[#0d1519] border border-white/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{categoryFilter === 'all' ? 'Competições Ativas' : 'Torneios no Filtro'}</span>
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            </div>
            <div className="font-display font-extrabold text-3xl text-white mt-1.5 font-mono-tabular">
              {aggregatedFiltered.activeCompetitionCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {displayedScopeCount} carregado(s) nesta seleção
            </div>
          </div>

          <div className="rounded-xl bg-[#0d1519] border border-amber-400/25 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>Chuteira de Ouro</span>
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
            </div>
            {topScorerOverall ? (
              <div className="mt-1.5 min-w-0">
                <div className="font-display font-extrabold text-xl text-white truncate">
                  {topScorerOverall.name}
                </div>
                <div className="text-[11px] text-amber-200 font-semibold font-mono-tabular">
                  {topScorerOverall.goals} gol(s) · {topScorerOverall.clubShortName}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 mt-2">Aguardando gols</div>
            )}
          </div>

          <div className="rounded-xl bg-[#0d1519] border border-sky-400/25 p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
              <span>Rei das Assistências</span>
              <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            </div>
            {topAssisterOverall ? (
              <div className="mt-1.5 min-w-0">
                <div className="font-display font-extrabold text-xl text-white truncate">
                  {topAssisterOverall.name}
                </div>
                <div className="text-[11px] text-sky-200 font-semibold font-mono-tabular">
                  {topAssisterOverall.assists} assist. · {topAssisterOverall.clubShortName}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 mt-2">Aguardando assistências</div>
            )}
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="rounded-xl bg-[#0d1519] border border-white/10 p-4 space-y-3">
        {/* Competition Category Switcher: Todas | Estaduais | Brasileirão | Copas Internacionais */}
        {!compact && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {CATEGORY_TABS.map(({ id, label, Icon, activeCls, badgeCls }) => {
              const summary = bundle.categoryCounts[id];
              const isActive = categoryFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectCategory(id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isActive
                      ? activeCls
                      : 'bg-[#080e11] border-white/10 text-slate-200 hover:bg-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{label}</div>
                      <div
                        className={`text-[10px] font-mono-tabular truncate ${
                          isActive ? 'opacity-80 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {summary.goals} gol(s) · {summary.matches}J
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono-tabular shrink-0 ${
                      isActive ? badgeCls : 'bg-white/8 text-slate-300'
                    }`}
                  >
                    {summary.scopes}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Metric Switcher + Specific Competition Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'goals' as const, label: 'Artilheiros', Icon: Target, activeCls: 'bg-amber-400 text-slate-950' },
                { id: 'assists' as const, label: 'Assistências', Icon: Sparkles, activeCls: 'bg-sky-400 text-slate-950' },
                { id: 'contributions' as const, label: 'Gols + Assist.', Icon: Flame, activeCls: 'bg-emerald-500 text-slate-950' },
              ] as const
            ).map(({ id, label, Icon, activeCls }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMetric(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  metric === id
                    ? activeCls
                    : 'bg-[#080e11] hover:bg-white/10 text-slate-300 border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {!compact && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                Torneio:
              </span>
              <select
                value={scopeId}
                onChange={(e) => setScopeId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white font-semibold focus:outline-none focus:border-emerald-500 max-w-[290px]"
              >
                <option value="all">
                  {categoryFilter === 'all'
                    ? `Todos os Torneios Ativos (${filteredScopes.length})`
                    : `Todos · ${getCategoryLabel(categoryFilter)} (${filteredScopes.length})`}
                </option>
                {filteredScopes.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.label} ({sc.playedMatches}J · {sc.totalGoals}G)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Search, Position Filter & Advanced Filters Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogador, clube ou competição..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#080e11] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {POSITION_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setPosFilter(g.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                    posFilter === g.id
                      ? 'bg-white/15 text-white border border-white/25'
                      : 'bg-[#080e11] text-slate-400 hover:text-white border border-white/5'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                showAdvanced || activeAdvancedFilterCount > 0
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                  : 'bg-[#080e11] text-slate-300 hover:text-white border-white/10'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Avançados
              {activeAdvancedFilterCount > 0 && (
                <span className="px-1.5 py-0 rounded bg-emerald-400 text-slate-950 text-[10px] font-extrabold font-mono-tabular">
                  {activeAdvancedFilterCount}
                </span>
              )}
            </button>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Expanded Advanced Filters Row */}
        {showAdvanced && (
          <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {!compact && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Formato do torneio
                </label>
                <select
                  value={formatFilter}
                  onChange={(e) => {
                    setFormatFilter(e.target.value as LeaderFormatFilter);
                    setScopeId('all');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white font-semibold focus:outline-none focus:border-emerald-500"
                >
                  {FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!compact && categoryFilter === 'estadual' && availableStates.length > 0 && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Estado (UF)
                </label>
                <select
                  value={stateFilter}
                  onChange={(e) => {
                    setStateFilter(e.target.value);
                    setScopeId('all');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white font-semibold focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">Todos os Estados ({availableStates.length})</option>
                  {availableStates.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ordenação
              </label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setSortMode('total')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    sortMode === 'total'
                      ? 'bg-white/15 text-white border-white/25'
                      : 'bg-[#080e11] text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  Total
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('average')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    sortMode === 'average'
                      ? 'bg-white/15 text-white border-white/25'
                      : 'bg-[#080e11] text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  Média / jogo
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Mínimo de jogos
              </label>
              <div className="grid grid-cols-4 gap-1">
                {MIN_MATCHES_OPTIONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMinMatches(n)}
                    className={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold font-mono-tabular border cursor-pointer ${
                      minMatches === n
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                        : 'bg-[#080e11] text-slate-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {n}+
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Origem dos dados
              </label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setOnlyUserClub((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer truncate ${
                    onlyUserClub
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                      : 'bg-[#080e11] text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  Meu clube
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyRealStats((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer truncate ${
                    onlyRealStats
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                      : 'bg-[#080e11] text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  Só jogos 3D
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {sortedAndFiltered.length === 0 ? (
        <div className="rounded-xl bg-[#0d1519] border border-white/10 p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="font-display font-bold text-xl text-white">
            {categoryFilter === 'all'
              ? 'Nenhum gol ou assistência encontrado'
              : `Nenhum registro em ${getCategoryLabel(categoryFilter)}`}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {hasAnyFilter
              ? 'Nenhum jogador corresponde aos filtros selecionados. Ajuste a categoria, formato, posição ou termo de busca.'
              : 'Jogue em 3D ou simule rodadas em qualquer competição (Estaduais, Brasileirão, Copas Internacionais ou Carreira) para acompanhar o ranking.'}
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer hover:bg-emerald-400 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mostrar todas as competições
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          {!compact && podium.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {podium.map((player, idx) => {
                const club = CLUBS_BY_ID[player.clubId];
                const medalStyles =
                  idx === 0
                    ? {
                        ring: 'border-amber-400/55 bg-[#12170e]',
                        badge: 'bg-amber-400 text-slate-950',
                        label: '1º LÍDER',
                        valText: 'text-amber-300',
                      }
                    : idx === 1
                    ? {
                        ring: 'border-slate-300/35 bg-[#0f161b]',
                        badge: 'bg-slate-200 text-slate-950',
                        label: '2º LUGAR',
                        valText: 'text-slate-100',
                      }
                    : {
                        ring: 'border-orange-400/35 bg-[#141210]',
                        badge: 'bg-orange-400 text-slate-950',
                        label: '3º LUGAR',
                        valText: 'text-orange-300',
                      };
                const val = getMetricValue(player);
                const avg = getMetricAverage(player).toFixed(2);

                return (
                  <div
                    key={player.playerKey}
                    onClick={() => onSelectClub?.(player.clubId)}
                    className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${medalStyles.ring} ${
                      onSelectClub ? 'cursor-pointer hover:brightness-110 transition-all' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <PlayerAvatarPhoto
                          name={player.name}
                          clubName={player.clubName}
                          number={player.number}
                          primaryColor={player.clubPrimaryColor}
                          size="md"
                        />
                        {club && (
                          <div className="absolute -bottom-1 -right-1 rounded-full bg-[#080e11] p-0.5 border border-white/20">
                            <ClubCrest club={club} size={16} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${medalStyles.badge}`}>
                            {medalStyles.label}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {player.position}
                          </span>
                        </div>
                        <div className="font-display font-extrabold text-lg text-white truncate mt-0.5">
                          {player.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {player.clubShortName} · {(player.competitionBadges ?? [player.competitionShortName]).slice(0, 2).join(', ')}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`font-display font-extrabold text-3xl font-mono-tabular leading-none ${medalStyles.valText}`}>
                        {val}
                      </div>
                      <div className="text-[10px] font-bold uppercase text-slate-400 mt-1">
                        {metricLabel}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {player.matches}J · {avg}/j
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Ranked Leaderboard Table */}
          <div className="rounded-xl bg-[#0d1519] border border-white/10 overflow-hidden">
            <div className="px-4 py-2 border-b border-white/10 bg-[#080e11] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                Exibindo <strong className="text-white font-mono-tabular">{tableRows.length}</strong> de{' '}
                <strong className="text-white font-mono-tabular">{sortedAndFiltered.length}</strong>{' '}
                jogador(es) · <strong className="text-slate-200">{getCategoryLabel(categoryFilter)}</strong>
                {sortMode === 'average' && <span className="text-emerald-300"> · ordenado por média/jogo</span>}
              </span>
              {sortedAndFiltered.length > tableRows.length && (
                <span className="text-[10px] text-slate-500">
                  Mostrando os {tableRows.length} primeiros
                </span>
              )}
            </div>
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#080e11] z-10 border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="text-left py-2.5 pl-3 w-10">#</th>
                    <th className="text-left py-2.5">Jogador</th>
                    <th className="text-left py-2.5">Clube</th>
                    {!compact && <th className="text-left py-2.5 hidden sm:table-cell">Torneio</th>}
                    <th className="text-center py-2.5">Pos</th>
                    <th className="text-right py-2.5">J</th>
                    <th className={`text-right py-2.5 ${metric === 'goals' ? 'text-amber-300' : ''}`}>G</th>
                    <th className={`text-right py-2.5 ${metric === 'assists' ? 'text-sky-300' : ''}`}>A</th>
                    <th className={`text-right py-2.5 ${metric === 'contributions' ? 'text-emerald-300' : ''}`}>G+A</th>
                    <th className="text-right py-2.5 pr-3 hidden md:table-cell">Média</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((entry, idx) => {
                    const club = CLUBS_BY_ID[entry.clubId];
                    const mainVal = getMetricValue(entry);
                    const pct = Math.max(6, Math.round((mainVal / maxMetricVal) * 100));
                    const barColor =
                      metric === 'assists'
                        ? 'bg-sky-400'
                        : metric === 'contributions'
                        ? 'bg-emerald-400'
                        : 'bg-amber-400';
                    const avgDisplay = getMetricAverage(entry).toFixed(2);
                    const cats = entry.competitionCategories ?? [entry.competitionCategory];

                    return (
                      <tr
                        key={entry.playerKey}
                        onClick={() => onSelectClub?.(entry.clubId)}
                        className={`border-b border-white/5 transition-colors ${
                          entry.isUserClub ? 'bg-emerald-500/10' : 'hover:bg-white/5'
                        } ${onSelectClub ? 'cursor-pointer' : ''}`}
                      >
                        <td className="py-2.5 pl-3 font-mono-tabular font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <PlayerAvatarPhoto
                              name={entry.name}
                              clubName={entry.clubName}
                              number={entry.number}
                              primaryColor={entry.clubPrimaryColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate flex items-center gap-1.5">
                                <span>{entry.name}</span>
                                {entry.isRealStat && (
                                  <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                                    3D
                                  </span>
                                )}
                              </div>
                              <div className="w-24 h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${barColor}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-1.5">
                            {club && <ClubCrest club={club} size={18} />}
                            <span className="text-slate-200 font-semibold whitespace-nowrap">
                              {entry.clubShortName}
                            </span>
                          </div>
                        </td>
                        {!compact && (
                          <td className="py-2.5 hidden sm:table-cell text-[11px] text-slate-400 max-w-[190px]">
                            <div className="flex items-center gap-1 flex-wrap">
                              {cats.map((c) => {
                                const tag = getCategoryTagStyle(c);
                                return (
                                  <span
                                    key={c}
                                    className={`px-1 py-0 rounded border text-[9px] font-extrabold ${tag.cls}`}
                                  >
                                    {tag.label}
                                  </span>
                                );
                              })}
                              <span className="truncate">
                                {(entry.competitionBadges ?? [entry.competitionShortName]).join(' · ')}
                              </span>
                            </div>
                          </td>
                        )}
                        <td className="py-2.5 text-center">
                          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[10px] font-bold text-slate-300">
                            {entry.position}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular text-slate-300">
                          {entry.matches}
                        </td>
                        <td className={`py-2.5 text-right font-mono-tabular font-bold ${metric === 'goals' ? 'text-amber-300 text-sm' : 'text-slate-200'}`}>
                          {entry.goals}
                        </td>
                        <td className={`py-2.5 text-right font-mono-tabular font-bold ${metric === 'assists' ? 'text-sky-300 text-sm' : 'text-slate-200'}`}>
                          {entry.assists}
                        </td>
                        <td className={`py-2.5 text-right font-mono-tabular font-bold ${metric === 'contributions' ? 'text-emerald-300 text-sm' : 'text-slate-200'}`}>
                          {entry.contributions}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-400 hidden md:table-cell">
                          {avgDisplay}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

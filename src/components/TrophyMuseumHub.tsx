import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Crown,
  Landmark,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ALL_COUNTRY_OPTIONS,
  CLUBS,
  CLUBS_BY_ID,
  getTeamCountryKey,
  getTeamCountryLabel,
} from '../data/brazilianFootball';
import { FORMATIONS, formatClubDivisionLabel } from '../data/careerUtils';
import {
  getClubTrophyCount,
  getClubTrophyMuseum,
} from '../data/clubTrophyMuseum';
import { useLanguage } from '../data/i18n';
import {
  CareerState,
  ChampionSquadMember,
  ChampionshipWinnerRecord,
  ClubTrophyExhibit,
  CompetitionSeasonState,
  TrophyTier,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { Trophy3DViewer } from './Trophy3DViewer';

interface TrophyMuseumHubProps {
  career: CareerState | null;
  seasonStates: Record<string, CompetitionSeasonState>;
  championshipWinners?: ChampionshipWinnerRecord[];
  initialClubId?: string | null;
  onBack: () => void;
}

type DivFilter = 'Todos' | 'selecoes' | 'internacional' | 'A' | 'B' | 'C' | 'D' | 'sem_divisao';
type TierFilter = 'all' | 'intl' | 'nacional' | 'regional_est' | 'user';

const TIER_LABELS: Record<TrophyTier, string> = {
  mundial: 'Mundial',
  continental: 'Continental',
  nacional: 'Nacional',
  regional: 'Regional',
  estadual: 'Estadual',
};

const TIER_TEXT_COLORS: Record<TrophyTier, string> = {
  mundial: 'text-amber-300',
  continental: 'text-amber-400',
  nacional: 'text-emerald-400',
  regional: 'text-sky-300',
  estadual: 'text-slate-300',
};

export const TrophyMuseumHub: React.FC<TrophyMuseumHubProps> = ({
  career,
  seasonStates,
  championshipWinners = [],
  initialClubId,
  onBack,
}) => {
  const { t } = useLanguage();
  const defaultClubId =
    initialClubId && CLUBS_BY_ID[initialClubId]
      ? initialClubId
      : career?.clubId && CLUBS_BY_ID[career.clubId]
      ? career.clubId
      : 'flamengo';

  const [selectedClubId, setSelectedClubId] = useState<string>(defaultClubId);
  const [clubQuery, setClubQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<string>('Todos');
  const [ufFilter, setUfFilter] = useState<string>('Todos');
  const [divFilter, setDivFilter] = useState<DivFilter>('Todos');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [exhibitQuery, setExhibitQuery] = useState('');
  const [selectedExhibitId, setSelectedExhibitId] = useState<string | null>(null);
  const [selectedPlayerIdx, setSelectedPlayerIdx] = useState<number>(0);
  const [ceremonyLiftSignal, setCeremonyLiftSignal] = useState<number>(0);

  const brazilUfList = useMemo(
    () => Array.from(new Set(CLUBS.filter((c) => !c.isWorldClub && !c.isNationalTeam).map((c) => c.state))).sort(),
    []
  );

  const filteredClubs = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    return CLUBS.filter((c) => {
      if (countryFilter !== 'Todos' && getTeamCountryKey(c) !== countryFilter) return false;
      if (countryFilter === 'Brasil' && ufFilter !== 'Todos' && c.state !== ufFilter) return false;
      if (divFilter === 'selecoes') {
        if (!c.isNationalTeam) return false;
      } else if (divFilter === 'internacional') {
        if (!c.isWorldClub || c.isNationalTeam) return false;
      } else if (divFilter !== 'Todos') {
        if (c.isWorldClub || c.isNationalTeam || (c.nationalDivision ?? 'sem_divisao') !== divFilter) return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        (c.countryName?.toLowerCase().includes(q) ?? false) ||
        (c.leagueName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [clubQuery, countryFilter, ufFilter, divFilter]);

  const activeClub = CLUBS_BY_ID[selectedClubId] ?? CLUBS[0];

  const allExhibits = useMemo(
    () => getClubTrophyMuseum(activeClub, career, seasonStates, championshipWinners),
    [activeClub, career, seasonStates, championshipWinners]
  );

  const filteredExhibits = useMemo(() => {
    const q = exhibitQuery.trim().toLowerCase();
    return allExhibits.filter((e) => {
      if (tierFilter === 'intl' && e.tier !== 'mundial' && e.tier !== 'continental') return false;
      if (tierFilter === 'nacional' && e.tier !== 'nacional') return false;
      if (tierFilter === 'regional_est' && e.tier !== 'estadual' && e.tier !== 'regional') return false;
      if (tierFilter === 'user' && e.source === 'historico') return false;
      if (!q) return true;
      return (
        String(e.year).includes(q) ||
        e.shortCompetition.toLowerCase().includes(q) ||
        e.competitionName.toLowerCase().includes(q) ||
        e.coachName.toLowerCase().includes(q)
      );
    });
  }, [allExhibits, tierFilter, exhibitQuery]);

  useEffect(() => {
    if (filteredExhibits.length === 0) {
      setSelectedExhibitId(null);
      return;
    }
    if (!selectedExhibitId || !filteredExhibits.some((e) => e.id === selectedExhibitId)) {
      setSelectedExhibitId(filteredExhibits[0].id);
      setSelectedPlayerIdx(0);
    }
  }, [filteredExhibits, selectedExhibitId]);

  const activeExhibit: ClubTrophyExhibit | null = useMemo(
    () =>
      filteredExhibits.find((e) => e.id === selectedExhibitId) ??
      filteredExhibits[0] ??
      null,
    [filteredExhibits, selectedExhibitId]
  );

  const starters = useMemo(
    () => (activeExhibit ? activeExhibit.squad.filter((p) => p.isStarter).slice(0, 11) : []),
    [activeExhibit]
  );

  const reserves = useMemo(
    () => (activeExhibit ? activeExhibit.squad.filter((p) => !p.isStarter) : []),
    [activeExhibit]
  );

  const highlightedMember: ChampionSquadMember | null = useMemo(() => {
    if (!activeExhibit || activeExhibit.squad.length === 0) return null;
    return activeExhibit.squad[selectedPlayerIdx] ?? activeExhibit.squad[0];
  }, [activeExhibit, selectedPlayerIdx]);

  const museumCounts = useMemo(() => {
    const intl = allExhibits.filter((e) => e.tier === 'mundial' || e.tier === 'continental').length;
    const nat = allExhibits.filter((e) => e.tier === 'nacional').length;
    const est = allExhibits.filter((e) => e.tier === 'estadual' || e.tier === 'regional').length;
    const user = allExhibits.filter((e) => e.source !== 'historico').length;
    return { intl, nat, est, user };
  }, [allExhibits]);

  const careerClub = career ? CLUBS_BY_ID[career.clubId] ?? null : null;

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="border-b border-white/10 bg-[#0b1115] px-6 py-4">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.backLabel}
            </button>
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <Landmark className="w-5 h-5 text-amber-400" />
              <span className="font-display font-extrabold text-2xl tracking-wide text-white">
                {t.museumTitle}
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400">
            <span>{CLUBS.length} Clubs</span>
            <span aria-hidden="true">·</span>
            <span>{t.museumSubtitle}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {careerClub ? (
              <button
                onClick={() => {
                  setSelectedClubId(careerClub.id);
                  setTierFilter('all');
                  setExhibitQuery('');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trophy className="w-4 h-4" />
                Meu Clube ({careerClub.shortName})
              </button>
            ) : (
              <button
                onClick={() => {
                  setClubQuery('');
                  setCountryFilter('Todos');
                  setUfFilter('Todos');
                  setDivFilter('Todos');
                  setTierFilter('all');
                }}
                className="px-4 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Limpar Filtros
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Museum Content */}
      <main className="max-w-[1400px] mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Directory: All 276 Clubs */}
        <aside className="lg:col-span-4 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display font-bold text-2xl text-white">
              Galeria de Clubes ({filteredClubs.length})
            </h2>
            <p className="text-xs text-slate-400">
              Escolha qualquer clube do mundo para visitar sua sala de troféus e escalações campeãs.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={clubQuery}
                onChange={(e) => setClubQuery(e.target.value)}
                placeholder="Buscar clube, país, liga ou cidade..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#080e11] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label="Separar clubes por país"
                value={countryFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setCountryFilter(next);
                  setUfFilter('Todos');
                  if (next !== 'Todos' && next !== 'Brasil' && divFilter !== 'Todos' && divFilter !== 'selecoes' && divFilter !== 'internacional') {
                    setDivFilter('Todos');
                  }
                }}
                className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/12 text-xs text-white"
              >
                <option value="Todos">Todos os Países ({ALL_COUNTRY_OPTIONS.length})</option>
                {ALL_COUNTRY_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label} ({opt.count})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por divisão ou liga"
                value={divFilter}
                onChange={(e) => setDivFilter(e.target.value as DivFilter)}
                className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/12 text-xs text-white"
              >
                <option value="Todos">Todas as Ligas &amp; Divisões</option>
                <option value="selecoes">Copa do Mundo (Seleções)</option>
                <option value="internacional">Ligas Internacionais (Clubes)</option>
                <option value="A">BR Série A</option>
                <option value="B">BR Série B</option>
                <option value="C">BR Série C</option>
                <option value="D">BR Série D</option>
                <option value="sem_divisao">BR Sem Divisão Nacional</option>
              </select>
            </div>

            {countryFilter === 'Brasil' && (
              <select
                aria-label="Filtrar clubes brasileiros por estado"
                value={ufFilter}
                onChange={(e) => setUfFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-emerald-500/30 text-xs text-emerald-300"
              >
                <option value="Todos">Brasil: Todos os 27 Estados (UFs)</option>
                {brazilUfList.map((uf) => (
                  <option key={uf} value={uf}>
                    Estado: {uf}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredClubs.map((club) => {
              const selected = club.id === activeClub.id;
              const trophyCount = getClubTrophyCount(club.id, career, seasonStates, championshipWinners);
              const divText = formatClubDivisionLabel(club);
              return (
                <button
                  key={club.id}
                  onClick={() => {
                    setSelectedClubId(club.id);
                    setTierFilter('all');
                    setExhibitQuery('');
                    setSelectedExhibitId(null);
                    setSelectedPlayerIdx(0);
                  }}
                  className={`w-full flex items-center justify-between gap-3 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-amber-400/12 border-amber-400/50 text-white'
                      : 'bg-[#080e11] border-white/8 hover:border-white/25 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest club={club} size={36} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{club.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {club.isNationalTeam ? 'Seleção Nacional' : `${club.city}, ${getTeamCountryLabel(club)}`} · {divText}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular font-bold text-xs text-amber-300">
                      {trophyCount} {trophyCount === 1 ? 'taça' : 'taças'}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-slate-500">
                      OVR {club.rating.ovr}
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredClubs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-400">
                Nenhum clube encontrado para esse filtro.
              </div>
            )}
          </div>
        </aside>

        {/* Right Exhibition Hall */}
        <section className="lg:col-span-8 space-y-6 min-w-0">
          {/* Monumental Club Header */}
          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4 min-w-0">
                <ClubCrest club={activeClub} size={68} />
                <div className="min-w-0 space-y-1">
                  <div className="text-xs uppercase tracking-widest text-amber-300 font-semibold">
                    Acervo Oficial · {activeClub.city}, {activeClub.countryName ?? activeClub.state}
                  </div>
                  <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white truncate">
                    {activeClub.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>Estádio {activeClub.stadium}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Capacidade {activeClub.capacity.toLocaleString('pt-BR')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatClubDivisionLabel(activeClub)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-[#080e11] border border-white/10 rounded-xl px-4 py-2.5 shrink-0">
                <KitPreviewSvg club={activeClub} kitChoice="home" size="sm" />
                <KitPreviewSvg club={activeClub} kitChoice="away" size="sm" />
              </div>
            </div>

            {/* 4-Column Museum Tally Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10">
              <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                <div className="text-[11px] text-slate-400">Mundial &amp; Continental</div>
                <div className="font-mono-tabular font-extrabold text-2xl text-amber-300 mt-0.5">
                  {museumCounts.intl}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                <div className="text-[11px] text-slate-400">Títulos Nacionais</div>
                <div className="font-mono-tabular font-extrabold text-2xl text-emerald-400 mt-0.5">
                  {museumCounts.nat}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                <div className="text-[11px] text-slate-400">Estaduais &amp; Regionais</div>
                <div className="font-mono-tabular font-extrabold text-2xl text-sky-300 mt-0.5">
                  {museumCounts.est}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                <div className="text-[11px] text-slate-400">Conquistados no Jogo</div>
                <div className="font-mono-tabular font-extrabold text-2xl text-white mt-0.5">
                  {museumCounts.user}
                </div>
              </div>
            </div>
          </div>

          {/* Trophy Shelf / Cabinet Selector */}
          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">
                  Sala de Troféus ({filteredExhibits.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Selecione um título para inspecionar a campanha e o elenco campeão completo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={exhibitQuery}
                    onChange={(e) => setExhibitQuery(e.target.value)}
                    placeholder="Ano ou título (ex: 1981)..."
                    className="pl-8 pr-3 py-1.5 w-48 rounded-lg bg-[#080e11] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex flex-wrap bg-[#080e11] border border-white/10 rounded-lg p-1 gap-1">
                  {(
                    [
                      ['all', 'Todos'],
                      ['intl', 'Mundial / Cont.'],
                      ['nacional', 'Nacionais'],
                      ['regional_est', 'Estaduais / Reg.'],
                      ...(museumCounts.user > 0 ? ([['user', 'Conquistados']] as const) : []),
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setTierFilter(id as TierFilter)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        tierFilter === id
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredExhibits.length === 0 ? (
              <div className="p-6 rounded-lg bg-[#080e11] border border-white/8 text-center text-xs text-slate-400">
                Nenhum título cadastrado nesta categoria para o {activeClub.name}. Selecione &ldquo;Todos&rdquo; para ver o acervo completo.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                {filteredExhibits.map((exhibit) => {
                  const selected = activeExhibit?.id === exhibit.id;
                  return (
                    <button
                      key={exhibit.id}
                      onClick={() => {
                        setSelectedExhibitId(exhibit.id);
                        setSelectedPlayerIdx(0);
                      }}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                        selected
                          ? 'bg-amber-400/12 border-amber-400/60 text-white'
                          : 'bg-[#080e11] border-white/10 hover:border-white/25 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-semibold uppercase tracking-wider ${TIER_TEXT_COLORS[exhibit.tier]}`}>
                          {TIER_LABELS[exhibit.tier]}
                          {exhibit.source !== 'historico' ? ' · Seu Título' : ''}
                        </span>
                        <span className="font-mono-tabular font-bold text-white">
                          {exhibit.year}
                        </span>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <Trophy
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            exhibit.tier === 'mundial' || exhibit.tier === 'continental'
                              ? 'text-amber-300'
                              : exhibit.tier === 'nacional'
                              ? 'text-emerald-400'
                              : 'text-sky-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-lg leading-tight text-white truncate">
                            {exhibit.shortCompetition}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {exhibit.decisiveScore}
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 pt-1 border-t border-white/8 truncate">
                        Téc. {exhibit.coachName} · {exhibit.squad.length} atletas
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Focused Exhibit: Memorial & Full Champion Squad */}
          {activeExhibit && (
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-6">
              {/* Interactive 3D Trophy Replica + Curatorial Plaque */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch border-b border-white/10 pb-6">
                <div className="xl:col-span-5">
                  <Trophy3DViewer
                    competitionName={activeExhibit.competitionName}
                    shortCompetition={activeExhibit.shortCompetition}
                    clubShortName={activeClub.shortName}
                    clubName={activeClub.name}
                    mvpName={activeExhibit.mvpName}
                    coachName={activeExhibit.coachName}
                    decisiveScore={activeExhibit.decisiveScore}
                    year={activeExhibit.year}
                    tier={activeExhibit.tier}
                    accentColor={activeClub.colors.primary}
                    secondaryColor={activeClub.colors.secondary}
                    autoCelebrate={activeExhibit.source !== 'historico'}
                    liftSignal={ceremonyLiftSignal}
                  />
                </div>

                <div className="xl:col-span-7 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className={`font-semibold uppercase tracking-wider ${TIER_TEXT_COLORS[activeExhibit.tier]}`}>
                            {TIER_LABELS[activeExhibit.tier]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-white font-semibold">
                            Temporada {activeExhibit.year}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Esquema {activeExhibit.formation}</span>
                          {activeExhibit.source !== 'historico' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400 font-semibold">
                                Conquistado em Campo no Mundial 26
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="font-display font-extrabold text-3xl text-white">
                          {activeExhibit.competitionName} ({activeExhibit.year})
                        </h2>
                      </div>

                      <div className="px-4 py-2.5 rounded-lg bg-[#080e11] border border-amber-400/25 text-right shrink-0">
                        <div className="text-[10px] uppercase tracking-wider text-amber-300">
                          Decisão / Campanha
                        </div>
                        <div className="font-display font-bold text-lg text-white">
                          {activeExhibit.decisiveScore}
                        </div>
                        <div className="text-[11px] text-slate-400">{activeExhibit.decisiveVenue}</div>
                      </div>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                      {activeExhibit.historicalNote}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setCeremonyLiftSignal((n) => n + 1)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shadow-lg"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        Erguer Taça, Fanfarra &amp; Narração
                      </button>
                      <span className="text-[11px] text-slate-400">
                        Ativa fanfarra oficial de estádio, narração do título, anéis de luz e confetes 3D nas cores do {activeClub.shortName}
                      </span>
                    </div>
                  </div>

                  {/* Accession Details Grid */}
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                      <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                        Técnico Campeão
                      </dt>
                      <dd className="text-xs font-bold text-white mt-1 truncate">
                        {activeExhibit.coachName}
                      </dd>
                    </div>
                    <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                      <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                        Campanha Oficial
                      </dt>
                      <dd className="text-xs font-mono-tabular font-bold text-emerald-300 mt-1 truncate">
                        {activeExhibit.campaignRecord}
                      </dd>
                    </div>
                    <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                      <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                        Craque do Título
                      </dt>
                      <dd className="text-xs font-bold text-amber-300 mt-1 truncate">
                        {activeExhibit.mvpName}
                      </dd>
                    </div>
                    <div className="p-3 rounded-lg bg-[#080e11] border border-white/8">
                      <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                        Artilheiro na Taça
                      </dt>
                      <dd className="text-xs font-bold text-white mt-1 truncate">
                        {activeExhibit.topScorerName}{' '}
                        <span className="font-mono-tabular text-emerald-400">
                          ({activeExhibit.topScorerGoals}G)
                        </span>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Champion Squad: Tactical Pitch + Complete Roster */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Tactical Lineup Pitch (11 Starters) */}
                <div className="xl:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-400" />
                      Escalação Titular Campeã ({activeExhibit.formation})
                    </h3>
                    <span className="text-[11px] text-slate-400">11 titulares</span>
                  </div>

                  <div className="relative w-full aspect-[4/3] rounded-xl bg-gradient-to-b from-[#0d4628] to-[#082f1b] border border-white/20 overflow-hidden">
                    <div className="absolute inset-3 border border-white/25 rounded-sm pointer-events-none" />
                    <div className="absolute top-3 bottom-3 left-1/2 w-px bg-white/25 pointer-events-none" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/25 pointer-events-none" />

                    {FORMATIONS[activeExhibit.formation].map((slot, idx) => {
                      const player = starters[idx];
                      if (!player) return null;
                      const leftPct = ((slot.x + 1.05) / 1.55) * 100;
                      const topPct = ((slot.z + 0.9) / 1.8) * 100;
                      const isMvp = player.name === activeExhibit.mvpName;
                      const isSelected = highlightedMember?.name === player.name && highlightedMember?.number === player.number;
                      return (
                        <button
                          key={`${slot.label}-${player.number}-${idx}`}
                          onClick={() => {
                            const squadIdx = activeExhibit.squad.findIndex(
                              (s) => s.name === player.name && s.number === player.number
                            );
                            if (squadIdx >= 0) setSelectedPlayerIdx(squadIdx);
                          }}
                          style={{
                            left: `${Math.max(9, Math.min(91, leftPct))}%`,
                            top: `${Math.max(12, Math.min(88, topPct))}%`,
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-transform hover:scale-105"
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-mono-tabular font-extrabold text-xs shadow-lg border ${
                              isSelected
                                ? 'bg-amber-400 text-slate-950 border-white'
                                : isMvp
                                ? 'bg-[#080e11] text-amber-300 border-amber-400'
                                : 'bg-[#080e11]/95 text-white border-white/40'
                            }`}
                          >
                            {player.number}
                          </div>
                          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-white whitespace-nowrap flex items-center gap-1">
                            {isMvp && <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />}
                            {player.name.split(' ').slice(-1)[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Highlighted Champion Spotlight */}
                  {highlightedMember && (
                    <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 flex items-center gap-4">
                      <PlayerAvatarPhoto
                        name={highlightedMember.name}
                        clubName={activeClub.name}
                        playerPhotoUrl={highlightedMember.playerPhotoUrl}
                        number={highlightedMember.number}
                        primaryColor={activeClub.colors.primary}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[11px] font-semibold text-amber-300">
                          {highlightedMember.roleTag || (highlightedMember.isStarter ? 'Titular Campeão' : 'Reserva Campeão')}
                        </div>
                        <div className="font-display font-bold text-xl text-white truncate">
                          #{highlightedMember.number} {highlightedMember.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono-tabular">
                          <span>{highlightedMember.position}</span>
                          <span aria-hidden="true">·</span>
                          <span>{highlightedMember.matches} jogos</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400 font-bold">{highlightedMember.goals} gols</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300 font-bold">{highlightedMember.assists} assist.</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-300 font-bold">Nota {highlightedMember.avgRating.toFixed(1)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Full Champion Squad Table */}
                <div className="xl:col-span-7 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-400" />
                      Elenco que Conquistou o Título ({activeExhibit.squad.length})
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Clique em um jogador para destacar
                    </span>
                  </div>

                  <div className="overflow-x-auto max-h-[430px] overflow-y-auto rounded-xl border border-white/10 bg-[#080e11]">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-[#0d1519] border-b border-white/10">
                        <tr className="text-slate-400">
                          <th className="py-2.5 px-3 text-left">#</th>
                          <th className="py-2.5 px-3 text-left">Jogador</th>
                          <th className="py-2.5 px-2 text-left">Pos</th>
                          <th className="py-2.5 px-2 text-left hidden sm:table-cell">Papel</th>
                          <th className="py-2.5 px-2 text-right">J</th>
                          <th className="py-2.5 px-2 text-right">G</th>
                          <th className="py-2.5 px-2 text-right">A</th>
                          <th className="py-2.5 px-3 text-right">Nota</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeExhibit.squad.map((member, idx) => {
                          const selected =
                            highlightedMember?.name === member.name &&
                            highlightedMember?.number === member.number;
                          const isMvp = member.name === activeExhibit.mvpName;
                          return (
                            <tr
                              key={`${member.number}-${member.name}-${idx}`}
                              onClick={() => setSelectedPlayerIdx(idx)}
                              className={`border-b border-white/5 cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-amber-400/12 text-white'
                                  : 'hover:bg-white/[0.03] text-slate-200'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono-tabular font-bold text-amber-300">
                                {member.number}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <PlayerAvatarPhoto
                                    name={member.name}
                                    clubName={activeClub.name}
                                    playerPhotoUrl={member.playerPhotoUrl}
                                    number={member.number}
                                    primaryColor={activeClub.colors.primary}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-white truncate flex items-center gap-1.5">
                                      <span>{member.name}</span>
                                      {isMvp && (
                                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      {member.isStarter ? 'Titular' : 'Reserva'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 font-mono-tabular text-emerald-400 font-semibold">
                                {member.position}
                              </td>
                              <td className="py-2.5 px-2 text-slate-400 hidden sm:table-cell">
                                {member.roleTag || 'Campeão'}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-300">
                                {member.matches}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono-tabular font-bold text-emerald-400">
                                {member.goals}
                              </td>
                              <td className="py-2.5 px-2 text-right font-mono-tabular font-bold text-amber-300">
                                {member.assists}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-sky-300">
                                {member.avgRating.toFixed(1)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {reserves.length > 0 && (
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        Inclui {starters.length} titulares e {reserves.length} reservas que atuaram na campanha do título.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

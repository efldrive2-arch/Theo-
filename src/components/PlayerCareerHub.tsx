import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BadgeCheck,
  Briefcase,
  Bus,
  CheckCircle2,
  Compass,
  CreditCard,
  Dumbbell,
  Eye,
  Flame,
  Footprints,
  Globe,
  Landmark,
  Lock,
  MapPin,
  Mic,
  Newspaper,
  Plane,
  Play,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Stamp,
  Star,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  Tv,
  Unlock,
  User,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  CLUBS,
  CLUBS_BY_ID,
  CLUB_ONLY_COUNTRY_OPTIONS,
  ONLY_CLUBS,
  getTeamCountryKey,
} from '../data/brazilianFootball';
import { BRAZIL_STATES_WORLD } from '../data/brazilStatesWorld';
import {
  DEFAULT_TACTICS,
  evaluateSeasonDivisionChange,
  findNationalCompetitionForClub,
  findStateCompetitionForClub,
  formatClubDivisionLabel,
  mergeCustomPlayerIntoSquad,
} from '../data/careerUtils';
import {
  PLAYER_CAREER_XP_PER_POINT,
  PlayerAttributeKey,
  PlayerTrainingFocus,
  acceptPlayerTransferOffer,
  advancePlayerCareerPhaseOrSeason,
  createInitialPlayerCareer,
  generatePlayerCareerOffers,
  getPlayerOverall,
  resolvePlayerCareerCompetition,
  runPlayerTrainingSession,
  simulatePlayerCareerRound,
  simulateRestOfPlayerTournament,
  upgradePlayerAttribute,
} from '../data/playerCareerUtils';
import {
  NATIONALITY_CATALOG,
  claimNaturalizationCard,
  ensurePlayerCareerPassport,
  getNaturalizationStatus,
  issueTravelTicketAndStamp,
  resolveMatchTransportMode,
  resolveNationalityEntry,
} from '../data/playerPassportUtils';
import { BROADCAST_PROFILES } from '../data/clubCulture';
import {
  BroadcastStyle,
  ContinentId,
  CustomPlayerProfile,
  CustomStadiumConfig,
  FirstPersonSceneMode,
  KitChoice,
  MatchConfig,
  PlayerCareerState,
  PlayerPosition,
  PressBoardRoomType,
} from '../types/football';
import {
  PressBoardOutcomeSummary,
  PressBoardSessionPayload,
  applyPressBoardSummaryToPlayerCareer,
  buildPressBoardSessionPayload,
  evaluateDecisiveMatchContext,
} from '../data/pressAndBoardUtils';
import { AwardCeremonyModal } from './AwardCeremonyModal';
import {
  KnockoutSetPieceTrainingModal,
  shouldAutoPromptKnockoutTraining,
} from './KnockoutSetPieceTrainingModal';
import { ClubCrest } from './ClubCrest';
import { FirstPersonExperienceModal } from './FirstPersonExperienceModal';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { PlayerRadarChart } from './PlayerRadarChart';
import { PressAndBoardModal } from './PressAndBoardModal';
import { Trophy3DViewer } from './Trophy3DViewer';

interface PlayerCareerHubProps {
  playerCareer: PlayerCareerState | null;
  customPlayer: CustomPlayerProfile | null;
  customStadium: CustomStadiumConfig | null;
  onUpdatePlayerCareer: (next: PlayerCareerState | null) => void;
  onStartMatch: (config: MatchConfig) => void;
  onOpenPlayerCreator?: () => void;
  onOpenMuseum?: (clubId: string) => void;
  onVisitStates?: () => void;
  onVisitCountries?: () => void;
  onSwitchToManagerCareer?: () => void;
  onBack: () => void;
}

type PlayerTab = 'temporada' | 'passaporte' | 'treino' | 'mercado' | 'estatisticas' | 'trofeus';

function buildStarterAttributesForPos(pos: PlayerPosition, tier: 'promessa' | 'ascensao' | 'estrela'): CustomPlayerProfile['attributes'] {
  const base = tier === 'estrela' ? 78 : tier === 'ascensao' ? 73 : 68;
  const clamp = (v: number) => Math.max(45, Math.min(92, v));
  if (pos === 'GOL') {
    return {
      pace: clamp(base - 14),
      shooting: clamp(base - 24),
      passing: clamp(base - 4),
      dribbling: clamp(base - 18),
      defending: clamp(base + 5),
      physical: clamp(base + 2),
    };
  }
  if (pos === 'ZAG') {
    return {
      pace: clamp(base - 3),
      shooting: clamp(base - 18),
      passing: clamp(base - 5),
      dribbling: clamp(base - 12),
      defending: clamp(base + 5),
      physical: clamp(base + 4),
    };
  }
  if (pos === 'LD' || pos === 'LE') {
    return {
      pace: clamp(base + 5),
      shooting: clamp(base - 8),
      passing: clamp(base),
      dribbling: clamp(base),
      defending: clamp(base + 1),
      physical: clamp(base - 1),
    };
  }
  if (pos === 'VOL') {
    return {
      pace: clamp(base - 2),
      shooting: clamp(base - 6),
      passing: clamp(base + 2),
      dribbling: clamp(base - 1),
      defending: clamp(base + 4),
      physical: clamp(base + 3),
    };
  }
  if (pos === 'MEI') {
    return {
      pace: clamp(base + 1),
      shooting: clamp(base + 1),
      passing: clamp(base + 5),
      dribbling: clamp(base + 4),
      defending: clamp(base - 16),
      physical: clamp(base - 5),
    };
  }
  return {
    pace: clamp(base + 4),
    shooting: clamp(base + 5),
    passing: clamp(base - 3),
    dribbling: clamp(base + 3),
    defending: clamp(base - 22),
    physical: clamp(base),
  };
}

export const PlayerCareerHub: React.FC<PlayerCareerHubProps> = ({
  playerCareer,
  customPlayer,
  customStadium,
  onUpdatePlayerCareer,
  onStartMatch,
  onOpenPlayerCreator,
  onOpenMuseum,
  onVisitStates,
  onVisitCountries,
  onSwitchToManagerCareer,
  onBack,
}) => {
  const [tab, setTab] = useState<PlayerTab>('temporada');
  const [showWizard, setShowWizard] = useState(!playerCareer);

  // Setup Wizard States
  const [athleteName, setAthleteName] = useState(customPlayer?.name || 'Gabriel Silva');
  const [shirtNumber, setShirtNumber] = useState(customPlayer?.number ?? 10);
  const [position, setPosition] = useState<PlayerPosition>(customPlayer?.position ?? 'ATA');
  const [birthCountryCode, setBirthCountryCode] = useState(customPlayer?.birthCountryCode ?? 'BRA');
  const [startAge, setStartAge] = useState(18);
  const [tier, setTier] = useState<'promessa' | 'ascensao' | 'estrela'>('ascensao');
  const [lockControl, setLockControl] = useState(true);
  const [clubQuery, setClubQuery] = useState('');
  const [continentFilter, setContinentFilter] = useState<'Todos' | ContinentId>('Todos');
  const [countryFilter, setCountryFilter] = useState<string>('Todos');
  const [divFilter, setDivFilter] = useState<'Todos' | 'A' | 'B' | 'C' | 'D' | 'sem_divisao' | 'internacional'>('Todos');
  const [selectedClubId, setSelectedClubId] = useState(
    customPlayer?.assignedClubId ?? ONLY_CLUBS[0]?.id ?? 'flamengo'
  );

  // Match Kit & Broadcast
  const [matchKit, setMatchKit] = useState<KitChoice>('home');
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');

  // Travel & First-Person Scene Modal States
  const [visitStateCode, setVisitStateCode] = useState<string>('RJ');
  const [visitCountryCode, setVisitCountryCode] = useState<string>('USA');
  const [povOpen, setPovOpen] = useState(false);
  const [povMode, setPovMode] = useState<FirstPersonSceneMode>('airplane');
  const [povOrigin, setPovOrigin] = useState<string | undefined>(undefined);
  const [povDestination, setPovDestination] = useState<string | undefined>(undefined);
  const [povTicketCode, setPovTicketCode] = useState<string | undefined>(undefined);

  // Award Ceremony & Press Conference Modal States
  const [awardCeremonyOpen, setAwardCeremonyOpen] = useState(false);
  const [setPieceTraining, setSetPieceTraining] = useState<{
    autoPrompt: boolean;
  } | null>(null);
  const [celebratedSeasonKey, setCelebratedSeasonKey] = useState<string | null>(null);
  const [briefedKeys, setBriefedKeys] = useState<string[]>([]);
  const [pressBoardModal, setPressBoardModal] = useState<{
    open: boolean;
    room: PressBoardRoomType;
    payload: PressBoardSessionPayload;
    launchMatchAfterSimMode: boolean | null;
    briefingKey?: string;
  } | null>(null);

  const countryOptions = useMemo(() => {
    const pool =
      continentFilter === 'Todos'
        ? ONLY_CLUBS
        : ONLY_CLUBS.filter((c) => (c.continent ?? 'América do Sul') === continentFilter);
    const allowed = new Set(pool.map((c) => getTeamCountryKey(c)));
    return CLUB_ONLY_COUNTRY_OPTIONS.filter((opt) => allowed.has(opt.key));
  }, [continentFilter]);

  const filteredClubs = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    return ONLY_CLUBS.filter((c) => {
      if (continentFilter !== 'Todos' && (c.continent ?? 'América do Sul') !== continentFilter) {
        return false;
      }
      if (countryFilter !== 'Todos' && getTeamCountryKey(c) !== countryFilter) {
        return false;
      }
      if (divFilter === 'internacional') {
        if (!c.isWorldClub) return false;
      } else if (divFilter !== 'Todos') {
        if (c.isWorldClub || (c.nationalDivision ?? 'A') !== divFilter) return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        (c.countryName?.toLowerCase().includes(q) ?? false) ||
        (c.leagueName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [clubQuery, continentFilter, countryFilter, divFilter]);

  const wizardClub = CLUBS_BY_ID[selectedClubId] ?? ONLY_CLUBS[0] ?? CLUBS[0];

  const handleStartPlayerCareer = () => {
    const chosenClub = CLUBS_BY_ID[selectedClubId] ?? ONLY_CLUBS[0] ?? CLUBS[0];
    const birthEntry = resolveNationalityEntry(birthCountryCode);
    const baseProfile: CustomPlayerProfile = {
      name: athleteName.trim() || 'Craque BR',
      number: Math.max(1, Math.min(99, shirtNumber || 10)),
      position,
      preferredFoot: customPlayer?.preferredFoot ?? 'Direito',
      playStyle:
        customPlayer?.playStyle ??
        (position === 'ATA'
          ? 'artilheiro'
          : position === 'MEI'
            ? 'maestro'
            : position === 'ZAG' || position === 'GOL'
              ? 'xerife'
              : position === 'VOL'
                ? 'motor'
                : 'velocista'),
      skinTone: customPlayer?.skinTone ?? '#b57b52',
      hairColor: customPlayer?.hairColor ?? '#181512',
      hairStyle: customPlayer?.hairStyle ?? 'fade',
      beardStyle: customPlayer?.beardStyle ?? 'none',
      bootColor: customPlayer?.bootColor ?? '#34d399',
      heightCm: customPlayer?.heightCm ?? 179,
      weightKg: customPlayer?.weightKg ?? 75,
      muscleTone: customPlayer?.muscleTone ?? 70,
      buildType: customPlayer?.buildType ?? 'atletico',
      assignedClubId: chosenClub.id,
      birthCountryCode: birthEntry.code,
      birthCountryName: birthEntry.name,
      attributes: customPlayer?.attributes
        ? customPlayer.attributes
        : buildStarterAttributesForPos(position, tier),
    };
    const next = createInitialPlayerCareer({
      profile: baseProfile,
      club: chosenClub,
      age: startAge,
      lockControlToPlayer: lockControl,
    });
    onUpdatePlayerCareer(next);
    setShowWizard(false);
    setTab('temporada');
  };

  const activeClub = playerCareer ? (CLUBS_BY_ID[playerCareer.clubId] ?? CLUBS[0]) : wizardClub;
  const ensuredCareerMemo = useMemo(
    () => (playerCareer ? ensurePlayerCareerPassport(playerCareer, activeClub) : null),
    [playerCareer, activeClub]
  );
  const natStatusMemo = useMemo(
    () => (ensuredCareerMemo ? getNaturalizationStatus(ensuredCareerMemo, activeClub) : null),
    [ensuredCareerMemo, activeClub]
  );
  const decisiveMatchEval = useMemo(() => {
    if (!playerCareer || !ensuredCareerMemo) return null;
    const comp = resolvePlayerCareerCompetition(ensuredCareerMemo, activeClub);
    if (!comp) return null;
    const fix = ensuredCareerMemo.seasonState.fixtures.find(
      (f) =>
        f.round === ensuredCareerMemo.seasonState.currentRound &&
        !f.played &&
        (f.homeId === playerCareer.clubId || f.awayId === playerCareer.clubId)
    );
    if (!fix) return null;
    const oppId = fix.homeId === playerCareer.clubId ? fix.awayId : fix.homeId;
    return evaluateDecisiveMatchContext({
      clubId: playerCareer.clubId,
      opponentId: oppId,
      competition: comp,
      seasonState: ensuredCareerMemo.seasonState,
      round: fix.round,
    });
  }, [playerCareer, ensuredCareerMemo, activeClub]);

  if (showWizard || !playerCareer || !ensuredCareerMemo || !natStatusMemo) {
    return (
      <div className="min-h-screen bg-[#070b0e] text-slate-100 p-6 md:p-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 mb-6">
            <button
              type="button"
              onClick={() => {
                if (playerCareer) setShowWizard(false);
                else onBack();
              }}
              className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {playerCareer ? 'Voltar para Carreira Atual' : 'Voltar ao Início'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {onSwitchToManagerCareer && (
                <button
                  type="button"
                  onClick={onSwitchToManagerCareer}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Briefcase className="w-4 h-4" />
                  Ir para Carreira de Técnico
                </button>
              )}
              {onOpenPlayerCreator && (
                <button
                  type="button"
                  onClick={onOpenPlayerCreator}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  Personalizar Aparência 3D
                </button>
              )}
              <span className="hidden sm:inline text-xs font-bold tracking-wider text-amber-400 uppercase">
                Carreira de Jogador 2026
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Athlete Creation */}
            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                <PlayerAvatarPhoto
                  name={athleteName || 'Craque'}
                  clubName={wizardClub.name}
                  number={shirtNumber}
                  primaryColor={wizardClub.colors.primary}
                  size="lg"
                />
                <div>
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                    Ficha do Atleta
                  </span>
                  <h1 className="font-display font-extrabold text-2xl text-white">
                    Crie Sua Lenda em Campo
                  </h1>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nome do Jogador</label>
                  <input
                    value={athleteName}
                    onChange={(e) => setAthleteName(e.target.value)}
                    maxLength={28}
                    className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Camisa #</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={shirtNumber}
                    onChange={(e) => setShirtNumber(Math.max(1, Math.min(99, Number(e.target.value) || 10)))}
                    className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white font-mono-tabular focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Posição em Campo</label>
                <div className="grid grid-cols-7 gap-1.5">
                  {(['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MEI', 'ATA'] as PlayerPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosition(pos)}
                      className={`py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                        position === pos
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">País Natal (Origem)</label>
                  <select
                    value={birthCountryCode}
                    onChange={(e) => setBirthCountryCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-sky-400/35 text-xs text-white"
                  >
                    {NATIONALITY_CATALOG.map((nat) => (
                      <option key={nat.code} value={nat.code}>
                        {nat.name} ({nat.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Idade Inicial</label>
                  <select
                    value={startAge}
                    onChange={(e) => setStartAge(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white"
                  >
                    {[16, 17, 18, 19, 20, 21, 22, 24].map((a) => (
                      <option key={a} value={a}>
                        {a} anos
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nível Inicial</label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value as 'promessa' | 'ascensao' | 'estrela')}
                    className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white"
                  >
                    <option value="promessa">Promessa (~68 OVR)</option>
                    <option value="ascensao">Revelação (~73 OVR)</option>
                    <option value="estrela">Craque (~78 OVR)</option>
                  </select>
                </div>
              </div>
              <div className="rounded-lg bg-[#081016] border border-sky-400/25 px-3 py-2 text-[11px] text-slate-300">
                Regra da Carteira de Naturalização: se você nascer em um país (ex: <strong>Indonésia</strong>) e atuar <strong>3 anos</strong> fora (ex: no <strong>Botafogo · Brasil</strong>), poderá tirar sua carteirinha para também ser considerado nacional mantendo sua origem!
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#080e11] border border-emerald-500/30 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockControl}
                  onChange={(e) => setLockControl(e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div>
                  <div className="font-bold text-emerald-300">
                    Controlar Apenas Meu Jogador em 3D (Player Lock)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Movimente apenas o seu atleta. Sem a bola, aperte Passe (J/E) para pedir a bola aos companheiros!
                  </div>
                </div>
              </label>

              <div className="p-3 rounded-lg bg-[#080e11] border border-white/10 flex items-center gap-3">
                <ClubCrest club={wizardClub} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase">
                    {wizardClub.countryName ?? 'Brasil'} · {formatClubDivisionLabel(wizardClub)}
                  </div>
                  <div className="text-sm font-extrabold text-white truncate">{wizardClub.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {findStateCompetitionForClub(wizardClub).shortName} ·{' '}
                    {findNationalCompetitionForClub(wizardClub).shortName}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartPlayerCareer}
                className="w-full py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm tracking-wide cursor-pointer"
              >
                Assinar Contrato Profissional
              </button>
            </div>

            {/* Right: Country-separated Club Picker */}
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    Escolha Seu Clube Inicial por País
                  </h2>
                  <p className="text-xs text-slate-400">
                    Comece na base/sem divisão (subindo no Top 5 para a Série D, C, B, A) ou em ligas internacionais.
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={clubQuery}
                    onChange={(e) => setClubQuery(e.target.value)}
                    placeholder="Buscar clube, país ou cidade..."
                    className="pl-9 pr-3 py-2 rounded-lg bg-[#070b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {(['Todos', 'América do Sul', 'Europa', 'América do Norte', 'África', 'Ásia', 'Oceania'] as const).map(
                    (cont) => (
                      <button
                        key={cont}
                        type="button"
                        onClick={() => {
                          setContinentFilter(cont);
                          setCountryFilter('Todos');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          continentFilter === cont
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-[#090f12] border border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {cont}
                      </button>
                    )
                  )}
                </div>

                <select
                  aria-label="Separar clubes por país"
                  value={countryFilter}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setCountryFilter(nextCountry);
                    if (nextCountry !== 'Todos' && nextCountry !== 'Brasil') setDivFilter('Todos');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#090f12] border border-amber-400/35 text-[11px] font-bold text-white"
                >
                  <option value="Todos">Todos os Países ({countryOptions.length})</option>
                  {countryOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {(
                  [
                    ['Todos', `Todos (${filteredClubs.length})`],
                    ['internacional', 'Ligas Internacionais'],
                    ['A', 'BR Série A'],
                    ['B', 'BR Série B'],
                    ['C', 'BR Série C'],
                    ['D', 'BR Série D'],
                    ['sem_divisao', 'Sem Divisão'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setDivFilter(id);
                      if (id !== 'Todos' && id !== 'internacional' && countryFilter !== 'Brasil') {
                        setCountryFilter('Brasil');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      divFilter === id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#090f12] border border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[430px] overflow-y-auto pr-1">
                {filteredClubs.map((club) => {
                  const selected = club.id === selectedClubId;
                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className={`flex items-center justify-between p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-[#090f12] border-white/8 hover:border-white/25 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ClubCrest club={club} size={34} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{club.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {club.city} · {club.countryName ?? club.state} ·{' '}
                            <span className={club.nationalDivision === 'sem_divisao' ? 'text-amber-300' : 'text-emerald-400'}>
                              {formatClubDivisionLabel(club)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular font-extrabold text-sm text-amber-400 ml-2">
                        {club.rating.ovr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const ensuredCareer = ensuredCareerMemo;
  const natStatus = natStatusMemo;
  const activeComp = resolvePlayerCareerCompetition(playerCareer, activeClub);
  const passport = ensuredCareer.passport!;
  const playerOvr = getPlayerOverall(playerCareer.player);
  const userFixture =
    playerCareer.seasonState.fixtures.find(
      (f) =>
        f.round === playerCareer.seasonState.currentRound &&
        !f.played &&
        (f.homeId === playerCareer.clubId || f.awayId === playerCareer.clubId)
    ) ?? null;

  const fixtureHomeClub = userFixture ? CLUBS_BY_ID[userFixture.homeId] ?? activeClub : activeClub;
  const fixtureAwayClub = userFixture ? CLUBS_BY_ID[userFixture.awayId] ?? activeClub : activeClub;
  const fixtureOppClub =
    fixtureHomeClub.id === activeClub.id ? fixtureAwayClub : fixtureHomeClub;
  const upcomingTransport = userFixture
    ? resolveMatchTransportMode({
        homeClub: fixtureHomeClub,
        awayClub: fixtureAwayClub,
        userClub: activeClub,
        competition: activeComp ?? undefined,
      })
    : 'onibus';

  const openPovScene = (
    sceneMode: FirstPersonSceneMode,
    opts?: {
      origin?: string;
      destination?: string;
      ticketCode?: string;
      opponent?: typeof activeClub | null;
    }
  ) => {
    setPovMode(sceneMode);
    setPovOrigin(opts?.origin ?? activeClub.city);
    setPovDestination(opts?.destination ?? fixtureHomeClub.city);
    setPovTicketCode(opts?.ticketCode ?? passport.tickets[0]?.code);
    setPovOpen(true);
  };

  const launchPlayerMatchNow = (
    stateSnapshot: PlayerCareerState,
    simulationMode = false
  ) => {
    if (!activeComp || !userFixture) return;
    const homeClub = CLUBS_BY_ID[userFixture.homeId];
    const awayClub = CLUBS_BY_ID[userFixture.awayId];
    if (!homeClub || !awayClub) return;

    const isUserHome = homeClub.id === stateSnapshot.clubId;
    const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
    const baseClub = isUserHome ? homeClub : awayClub;
    const customSquad = mergeCustomPlayerIntoSquad(baseClub.squad, stateSnapshot.player);

    // Stamp passport & issue delegation travel ticket when playing away or international competition
    if (!isUserHome || activeComp.category === 'internacional') {
      const mode = resolveMatchTransportMode({
        homeClub,
        awayClub,
        userClub: activeClub,
        competition: activeComp,
      });
      const { nextState } = issueTravelTicketAndStamp({
        state: stateSnapshot,
        originClub: activeClub,
        destinationCity: homeClub.city,
        destinationCountry: homeClub.countryName ?? 'Brasil',
        destinationCountryCode: homeClub.countryCode ?? 'BRA',
        destinationState: homeClub.state,
        purpose: `${activeComp.shortName} · vs ${homeClub.shortName}`,
        competitionShort: activeComp.shortName,
        transportMode: mode,
      });
      onUpdatePlayerCareer(nextState);
    }

    onStartMatch({
      homeClub,
      awayClub,
      competition: activeComp,
      lighting: 'night',
      halfDurationSeconds: 75,
      fixtureId: userFixture.id,
      isKnockout: activeComp.format === 'knockout',
      homeTactics: isUserHome ? DEFAULT_TACTICS : undefined,
      awayTactics: !isUserHome ? DEFAULT_TACTICS : undefined,
      homeKit: isUserHome ? matchKit : 'home',
      awayKit: !isUserHome ? matchKit : 'away',
      broadcastStyle,
      enableCeremony: true,
      customHomeSquad: isUserHome ? customSquad : undefined,
      customAwaySquad: !isUserHome ? customSquad : undefined,
      userSide,
      simulationMode,
      simSpeed: simulationMode ? 2 : 1,
      customStadium: isUserHome ? customStadium : null,
      lockedPlayerId: stateSnapshot.lockControlToPlayer ? 'custom-user-player' : undefined,
      playerCareerMode: true,
      sourceMode: 'player_career',
    });
  };

  const openPlayerPressBoard = (
    room: PressBoardRoomType,
    timing: 'pre_match' | 'post_match' = 'pre_match',
    launchMatchAfterSimMode: boolean | null = null,
    scoreOverride?: { homeGoals: number; awayGoals: number; isUserHome: boolean; oppClub: typeof activeClub }
  ) => {
    if (!activeComp) return;
    const isUserHome = scoreOverride?.isUserHome ?? (userFixture?.homeId === playerCareer.clubId);
    const opp = scoreOverride?.oppClub ?? fixtureOppClub;
    const payload = buildPressBoardSessionPayload({
      timing,
      club: activeClub,
      opponentClub: opp,
      competition: activeComp,
      seasonState: ensuredCareer.seasonState,
      isUserHome,
      speakerTitle: ensuredCareer.player.name,
      boardConfidence: ensuredCareer.coachTrust,
      teamMorale: ensuredCareer.fanPopularity,
      homeGoals: scoreOverride?.homeGoals,
      awayGoals: scoreOverride?.awayGoals,
      isPlayerCareer: true,
    });
    const briefingKey = userFixture
      ? `${ensuredCareer.seasonYear}-${ensuredCareer.activeCompetitionId}-${userFixture.id}`
      : undefined;
    setPressBoardModal({
      open: true,
      room,
      payload,
      launchMatchAfterSimMode,
      briefingKey,
    });
  };

  const handlePlayPlayerMatch = (simulationMode = false, skipTrainingPrompt = false) => {
    if (!activeComp || !userFixture) return;
    if (
      !simulationMode &&
      !skipTrainingPrompt &&
      activeComp.format === 'knockout' &&
      shouldAutoPromptKnockoutTraining()
    ) {
      setSetPieceTraining({ autoPrompt: true });
      return;
    }
    const briefingKey = `${ensuredCareer.seasonYear}-${ensuredCareer.activeCompetitionId}-${userFixture.id}`;
    if (decisiveMatchEval?.isDecisive && !briefedKeys.includes(briefingKey)) {
      openPlayerPressBoard('press', 'pre_match', simulationMode);
      return;
    }
    launchPlayerMatchNow(ensuredCareer, simulationMode);
  };

  const xpPct = Math.min(100, Math.round((playerCareer.xp / PLAYER_CAREER_XP_PER_POINT) * 100));

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#0b1216] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Início
            </button>
            <PlayerAvatarPhoto
              name={playerCareer.player.name}
              clubName={activeClub.name}
              number={playerCareer.player.number}
              primaryColor={activeClub.colors.primary}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display font-extrabold text-2xl text-white truncate">
                  #{playerCareer.player.number} {playerCareer.player.name}
                </h1>
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 font-mono-tabular text-xs font-extrabold">
                  OVR {playerOvr}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                  {playerCareer.player.position}
                </span>
              </div>
              <div className="text-xs text-slate-400 truncate">
                {activeClub.name} ({formatClubDivisionLabel(activeClub, playerCareer.currentNationalDivision)}) ·{' '}
                Temporada {playerCareer.seasonYear} · {playerCareer.age} anos ·{' '}
                <span className="text-sky-300 font-semibold">
                  Origem: {natStatus.birthCountryName}
                  {ensuredCareer.naturalizationCard
                    ? ` · Naturalizado: ${ensuredCareer.naturalizationCard.adoptedDemonym}`
                    : natStatus.isForeignCountry
                      ? ` (${natStatus.yearsInClubCountry}/${natStatus.yearsRequired} anos em ${natStatus.clubCountryName})`
                      : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div>
              <div className="text-slate-400">Valor</div>
              <div className="font-mono-tabular font-bold text-base text-emerald-400">
                R$ {playerCareer.marketValueMillions.toFixed(1)}M
              </div>
            </div>
            <div>
              <div className="text-slate-400">Nota Média</div>
              <div className="font-mono-tabular font-bold text-base text-amber-300">
                {playerCareer.seasonStats.avgRating.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Pontos Evolução</div>
              <div className="font-mono-tabular font-bold text-base text-sky-300">
                {playerCareer.attributePoints} PT
              </div>
            </div>

            {onVisitStates && (
              <button
                type="button"
                onClick={onVisitStates}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" />
                Visitar Estados
              </button>
            )}
            {onVisitCountries && (
              <button
                type="button"
                onClick={onVisitCountries}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5" />
                Visitar Países
              </button>
            )}

            {onSwitchToManagerCareer && (
              <div className="flex items-center p-1 rounded-lg bg-[#070b0e] border border-white/10">
                <button
                  type="button"
                  onClick={onSwitchToManagerCareer}
                  className="px-2.5 py-1 rounded text-slate-300 hover:text-emerald-300 font-bold text-[11px] cursor-pointer"
                >
                  Técnico
                </button>
                <span className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-bold text-[11px]">
                  Jogador
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              Nova Carreira
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto flex flex-wrap gap-1.5 mt-4">
          {(
            [
              ['temporada', Trophy, 'Temporada & Jogos'],
              [
                'passaporte',
                CreditCard,
                `Passaporte & Viagens${natStatus.canClaimCard ? ' (Carteira Disponível!)' : ''}`,
              ],
              ['treino', Dumbbell, `Treino & Evolução${playerCareer.attributePoints ? ` (+${playerCareer.attributePoints})` : ''}`],
              ['mercado', Globe, `Mercado & Seleção (${playerCareer.transferOffers.length})`],
              ['estatisticas', Activity, 'Estatísticas & Jogos'],
              ['trofeus', Award, `Troféus & Notícias (${playerCareer.trophies.length})`],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        {tab === 'temporada' && activeComp && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-amber-400 uppercase">{activeComp.name}</span>
                  <span className="font-mono-tabular">
                    Rodada {playerCareer.seasonState.currentRound}/{playerCareer.seasonState.totalRounds}
                  </span>
                </div>

                {/* Player Lock & Energy Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePlayerCareer({
                        ...playerCareer,
                        lockControlToPlayer: !playerCareer.lockControlToPlayer,
                      })
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                      playerCareer.lockControlToPlayer
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                        : 'bg-white/10 border border-white/15 text-slate-300'
                    }`}
                  >
                    {playerCareer.lockControlToPlayer ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    {playerCareer.lockControlToPlayer ? 'Foco Só no Meu Jogador: ON' : 'Controle Livre Time: ON'}
                  </button>
                  <div className="text-slate-300">
                    Fôlego: <strong className="text-emerald-400">{playerCareer.energy}%</strong> ·{' '}
                    <span className="text-amber-300 font-semibold">{playerCareer.squadRole}</span>
                  </div>
                </div>

                {/* Uniforme + Transmissão */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#080e11] border border-white/10">
                  <KitPreviewSvg club={activeClub} kitChoice={matchKit} size="sm" />
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 uppercase mb-1">Uniforme</label>
                      <select
                        value={matchKit}
                        onChange={(e) => setMatchKit(e.target.value as KitChoice)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                      >
                        <option value="home">1º Titular</option>
                        <option value="away">2º Reserva</option>
                        <option value="third">3º Alternativo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 uppercase mb-1">Transmissão TV</label>
                      <select
                        value={broadcastStyle}
                        onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                      >
                        {Object.values(BROADCAST_PROFILES).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.badgeText} · {b.name.split('(')[0].trim()}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {playerCareer.lastDivisionChange && playerCareer.lastDivisionChange.type !== 'stayed' && (
                  <div
                    className={`rounded-lg p-3 border text-xs ${
                      playerCareer.lastDivisionChange.type === 'promoted'
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    <div className="font-extrabold uppercase text-[11px]">
                      {playerCareer.lastDivisionChange.type === 'promoted'
                        ? `Acesso Conquistado (${playerCareer.lastDivisionChange.finishPos}º · ${playerCareer.lastDivisionChange.seasonYear})`
                        : `Descenso (${playerCareer.lastDivisionChange.seasonYear})`}
                    </div>
                    <div className="text-white font-semibold mt-0.5">
                      {formatClubDivisionLabel(activeClub, playerCareer.lastDivisionChange.from)} →{' '}
                      <span className="text-amber-300">
                        {formatClubDivisionLabel(activeClub, playerCareer.lastDivisionChange.to)}
                      </span>
                    </div>
                  </div>
                )}

                {playerCareer.seasonState.championId ? (
                  <div className="text-center py-2 space-y-4">
                    <Trophy3DViewer
                      competitionName={activeComp.name}
                      shortCompetition={activeComp.shortName}
                      clubShortName={CLUBS_BY_ID[playerCareer.seasonState.championId]?.shortName ?? activeClub.shortName}
                      year={playerCareer.seasonYear}
                      tier={playerCareer.phase === 'estadual' ? 'estadual' : 'nacional'}
                      accentColor={CLUBS_BY_ID[playerCareer.seasonState.championId]?.colors.primary ?? activeClub.colors.primary}
                      secondaryColor={CLUBS_BY_ID[playerCareer.seasonState.championId]?.colors.secondary ?? activeClub.colors.secondary}
                      heightClass="h-[225px]"
                      compact
                      autoCelebrate
                      ceremonyMode
                    />
                    <div>
                      <div className="text-xs text-amber-300 font-semibold uppercase">Campeão Definido</div>
                      <div className="font-display font-extrabold text-3xl text-white mt-1">
                        {CLUBS_BY_ID[playerCareer.seasonState.championId]?.name}
                      </div>
                      {playerCareer.phase === 'nacional' && !activeClub.isWorldClub && (() => {
                        const preview = evaluateSeasonDivisionChange({
                          club: activeClub,
                          comp: activeComp,
                          seasonState: playerCareer.seasonState,
                          seasonYear: playerCareer.seasonYear,
                          currentDivision: playerCareer.currentNationalDivision,
                        });
                        if (preview.change?.type === 'promoted') {
                          return (
                            <div className="mt-2 inline-block px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-emerald-300">
                              ACESSO GARANTIDO ({preview.change.finishPos}º lugar): sobe para a{' '}
                              {formatClubDivisionLabel(activeClub, preview.nextDivision)}!
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAwardCeremonyOpen(true)}
                        className="flex items-center justify-center gap-1.5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        Cerimônia de Premiação 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePlayerCareer(advancePlayerCareerPhaseOrSeason(playerCareer))}
                        className="py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
                      >
                        {playerCareer.phase === 'estadual'
                          ? `Avançar para o ${
                              findNationalCompetitionForClub(activeClub, playerCareer.currentNationalDivision).shortName
                            } ${playerCareer.seasonYear}`
                          : `Iniciar Temporada ${playerCareer.seasonYear + 1}`}
                      </button>
                    </div>
                  </div>
                ) : userFixture ? (
                  <>
                    <div className="flex items-center justify-between bg-[#080e11] border border-white/10 rounded-lg p-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={CLUBS_BY_ID[userFixture.homeId]} size={40} />
                        <div>
                          <div className="font-display font-bold text-lg text-white">
                            {CLUBS_BY_ID[userFixture.homeId]?.shortName}
                          </div>
                          <div className="text-[11px] text-slate-400">Mandante</div>
                        </div>
                      </div>
                      <span className="font-display font-extrabold text-xl text-slate-500">VS</span>
                      <div className="flex items-center gap-2.5 text-right">
                        <div>
                          <div className="font-display font-bold text-lg text-white">
                            {CLUBS_BY_ID[userFixture.awayId]?.shortName}
                          </div>
                          <div className="text-[11px] text-slate-400">Visitante</div>
                        </div>
                        <ClubCrest club={CLUBS_BY_ID[userFixture.awayId]} size={40} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handlePlayPlayerMatch(false)}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Jogar em 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePlayPlayerMatch(true)}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        <Tv className="w-4 h-4" />
                        Assistir 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const wasDecisive = Boolean(decisiveMatchEval?.isDecisive);
                          const fixId = userFixture.id;
                          const isUserHome = userFixture.homeId === playerCareer.clubId;
                          const oppClub = fixtureOppClub;
                          const next = simulatePlayerCareerRound(playerCareer);
                          onUpdatePlayerCareer(next);
                          if (wasDecisive) {
                            const updatedFix = next.seasonState.fixtures.find((f) => f.id === fixId);
                            openPlayerPressBoard('press', 'post_match', null, {
                              homeGoals: updatedFix?.homeGoals ?? 1,
                              awayGoals: updatedFix?.awayGoals ?? 0,
                              isUserHome,
                              oppClub,
                            });
                          }
                        }}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Simular Jogo
                      </button>
                    </div>
                    {activeComp.format === 'knockout' && (
                      <button
                        type="button"
                        onClick={() => setSetPieceTraining({ autoPrompt: false })}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer transition-colors"
                      >
                        <Target className="w-3.5 h-3.5 text-emerald-300" />
                        Treinar Pênaltis e Faltas (Mata-Mata)
                      </button>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const { nextState, ticket } = issueTravelTicketAndStamp({
                            state: ensuredCareer,
                            originClub: activeClub,
                            destinationCity: fixtureHomeClub.city,
                            destinationCountry: fixtureHomeClub.countryName ?? 'Brasil',
                            destinationCountryCode: fixtureHomeClub.countryCode ?? 'BRA',
                            destinationState: fixtureHomeClub.state,
                            purpose: `${activeComp.shortName} · vs ${fixtureOppClub.shortName}`,
                            competitionShort: activeComp.shortName,
                            transportMode: upcomingTransport,
                          });
                          onUpdatePlayerCareer(nextState);
                          openPovScene(upcomingTransport === 'aviao' ? 'airplane' : 'bus', {
                            origin: activeClub.city,
                            destination: fixtureHomeClub.city,
                            ticketCode: ticket.code,
                          });
                        }}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-[#101c22] border border-sky-400/35 text-sky-300 font-bold text-xs cursor-pointer"
                      >
                        {upcomingTransport === 'aviao' ? (
                          <Plane className="w-3.5 h-3.5" />
                        ) : (
                          <Bus className="w-3.5 h-3.5" />
                        )}
                        {upcomingTransport === 'aviao'
                          ? 'Embarcar no Avião (1ª Pessoa)'
                          : 'Viajar de Ônibus (1ª Pessoa)'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openPovScene('tunnel', {
                            origin: activeClub.city,
                            destination: fixtureHomeClub.stadium,
                          })
                        }
                        className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-[#101c22] border border-amber-400/35 text-amber-300 font-bold text-xs cursor-pointer"
                      >
                        <Footprints className="w-3.5 h-3.5" />
                        Indo para o Campo (1ª Pessoa)
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openPlayerPressBoard('press', 'pre_match', null)}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-amber-400/15 border border-amber-400/35 text-amber-300 font-bold text-xs cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        Coletiva de Imprensa
                      </button>
                      <button
                        type="button"
                        onClick={() => openPlayerPressBoard('board', 'pre_match', null)}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-bold text-xs cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        Reunião Diretoria
                      </button>
                    </div>
                    {playerCareer.lockControlToPlayer && (
                      <div className="text-[11px] text-emerald-300/90 text-center">
                        Dica em campo: Sem a bola, pressione <strong>Passe (J ou E)</strong> para pedir passe ao seu time!
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-4 space-y-3">
                    <p className="text-xs text-slate-300">
                      Seu time folga ou finalizou sua chave neste torneio. Avance para encerrar o campeonato.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdatePlayerCareer(simulatePlayerCareerRound(playerCareer))}
                        className="py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        Simular Rodada
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePlayerCareer(simulateRestOfPlayerTournament(playerCareer))}
                        className="py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        Finalizar Torneio
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Season Snapshot Card */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 grid grid-cols-4 gap-3 text-center">
                <div className="bg-[#080e11] rounded-lg p-2.5 border border-white/5">
                  <div className="text-[10px] text-slate-400">JOGOS</div>
                  <div className="font-mono-tabular text-lg font-extrabold text-white">
                    {playerCareer.seasonStats.matches}
                  </div>
                </div>
                <div className="bg-[#080e11] rounded-lg p-2.5 border border-white/5">
                  <div className="text-[10px] text-slate-400">GOLS</div>
                  <div className="font-mono-tabular text-lg font-extrabold text-emerald-400">
                    {playerCareer.seasonStats.goals}
                  </div>
                </div>
                <div className="bg-[#080e11] rounded-lg p-2.5 border border-white/5">
                  <div className="text-[10px] text-slate-400">ASSIST.</div>
                  <div className="font-mono-tabular text-lg font-extrabold text-amber-300">
                    {playerCareer.seasonStats.assists}
                  </div>
                </div>
                <div className="bg-[#080e11] rounded-lg p-2.5 border border-white/5">
                  <div className="text-[10px] text-slate-400">MOTM</div>
                  <div className="font-mono-tabular text-lg font-extrabold text-sky-300">
                    {playerCareer.seasonStats.motmCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Standings */}
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-2xl text-white">
                  Classificação · {activeComp.name}
                </h2>
                {['copa_sem_divisao', 'brasileirao_d', 'brasileirao_c', 'brasileirao_b'].includes(activeComp.id) && (
                  <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 rounded-lg">
                    1º ao 5º = Acesso de Divisão
                  </span>
                )}
              </div>
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-[#0d1519]">
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="py-2 text-left w-8">#</th>
                      <th className="py-2 text-left">Clube</th>
                      <th className="py-2 text-right">J</th>
                      <th className="py-2 text-right">V</th>
                      <th className="py-2 text-right">E</th>
                      <th className="py-2 text-right">D</th>
                      <th className="py-2 text-right">SG</th>
                      <th className="py-2 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {playerCareer.seasonState.standings.map((row, idx) => {
                      const c = CLUBS_BY_ID[row.clubId];
                      if (!c) return null;
                      const isUser = row.clubId === playerCareer.clubId;
                      const hasPromo = ['copa_sem_divisao', 'brasileirao_d', 'brasileirao_c', 'brasileirao_b'].includes(
                        activeComp.id
                      );
                      const isPromoPos = hasPromo && idx < 5;
                      return (
                        <tr
                          key={row.clubId}
                          className={`border-b border-white/5 ${
                            isUser ? 'bg-amber-400/15 text-white font-semibold' : 'text-slate-300'
                          }`}
                        >
                          <td className="py-2 font-mono-tabular">
                            <span className={isPromoPos ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                              {idx + 1}
                            </span>
                          </td>
                          <td className="py-2">
                            <div className="flex items-center gap-2">
                              <ClubCrest club={c} size={22} />
                              <span>{c.name}</span>
                              {isPromoPos && <span className="text-[10px] font-bold text-emerald-400">▲</span>}
                            </div>
                          </td>
                          <td className="py-2 text-right font-mono-tabular">{row.played}</td>
                          <td className="py-2 text-right font-mono-tabular">{row.won}</td>
                          <td className="py-2 text-right font-mono-tabular">{row.drawn}</td>
                          <td className="py-2 text-right font-mono-tabular">{row.lost}</td>
                          <td className="py-2 text-right font-mono-tabular">{row.gd}</td>
                          <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'passaporte' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Official Athlete Passport + 3-Year Naturalization Card */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-sky-400/30 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
                      Documento Oficial FIFA / Mundial 26
                    </div>
                    <h2 className="font-display font-extrabold text-2xl text-white">
                      Passaporte do Jogador
                    </h2>
                  </div>
                  <span className="font-mono-tabular text-xs font-extrabold text-amber-300 px-2.5 py-1 rounded bg-[#070d11] border border-amber-400/35">
                    {passport.passportNumber}
                  </span>
                </div>

                <div className="flex items-center gap-4 bg-[#080e11] border border-white/10 rounded-xl p-4">
                  <PlayerAvatarPhoto
                    name={playerCareer.player.name}
                    clubName={activeClub.name}
                    number={playerCareer.player.number}
                    primaryColor={activeClub.colors.primary}
                    size="lg"
                  />
                  <div className="space-y-1 text-xs min-w-0">
                    <div className="font-display font-extrabold text-lg text-white truncate">
                      {playerCareer.player.name}
                    </div>
                    <div className="text-slate-300">
                      País Natal (Origem):{' '}
                      <strong className="text-sky-300">
                        {natStatus.birthCountryName} ({natStatus.birthCountryCode})
                      </strong>
                    </div>
                    <div className="text-slate-300">
                      Nacionalidade Esportiva:{' '}
                      <strong className="text-emerald-400">
                        {natStatus.sportsCountryName} ({natStatus.sportsCountryCode})
                      </strong>
                    </div>
                    <div className="text-slate-400">
                      Clube Atual: <strong className="text-white">{activeClub.name}</strong> ({natStatus.clubCountryName})
                    </div>
                  </div>
                </div>

                {/* 3-Year Foreign Naturalization Card Box */}
                <div className="bg-[#080e11] border border-amber-400/30 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                      <BadgeCheck className="w-4 h-4" />
                      Carteira de Naturalização (3 Anos)
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-slate-300">
                      {natStatus.yearsInClubCountry} / {natStatus.yearsRequired} anos
                    </span>
                  </div>

                  {ensuredCareer.naturalizationCard ? (
                    <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/45 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between font-extrabold text-emerald-300">
                        <span>CARTEIRINHA EMITIDA · {ensuredCareer.naturalizationCard.documentNumber}</span>
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <p className="text-slate-100 leading-relaxed">
                        Nascido em <strong>{ensuredCareer.naturalizationCard.birthCountryName}</strong> e naturalizado{' '}
                        <strong className="text-amber-300">
                          {ensuredCareer.naturalizationCard.adoptedDemonym}
                        </strong>{' '}
                        após completar{' '}
                        <strong>{ensuredCareer.naturalizationCard.yearsCompleted} anos</strong> jogando pelo{' '}
                        <strong>{ensuredCareer.naturalizationCard.clubNameAtIssue}</strong>.
                      </p>
                    </div>
                  ) : natStatus.isForeignCountry ? (
                    <>
                      <div className="h-2.5 rounded bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((natStatus.yearsInClubCountry / natStatus.yearsRequired) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Você nasceu em <strong>{natStatus.birthCountryName}</strong> e está atuando em{' '}
                        <strong>{natStatus.clubCountryName}</strong> ({activeClub.shortName}).{' '}
                        {natStatus.canClaimCard
                          ? `Você completou ${natStatus.yearsInClubCountry} anos aqui e já pode tirar sua Carteira de Naturalização para ser considerado ${natStatus.clubCountryDemonym}!`
                          : `Faltam ${Math.max(0, natStatus.yearsRequired - natStatus.yearsInClubCountry)} temporada(s) jogando em ${natStatus.clubCountryName} para liberar a Carteira de Naturalização.`}
                      </p>
                      <button
                        type="button"
                        disabled={!natStatus.canClaimCard}
                        onClick={() =>
                          onUpdatePlayerCareer(claimNaturalizationCard(ensuredCareer, activeClub))
                        }
                        className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        {natStatus.canClaimCard
                          ? `Tirar Carteira de Naturalização (${natStatus.clubCountryDemonym})`
                          : `Aguarde completar 3 anos em ${natStatus.clubCountryName}`}
                      </button>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Você está jogando no seu próprio país natal (<strong>{natStatus.birthCountryName}</strong>). Transfira-se para um clube de outro país (na aba Mercado) e atue por 3 temporadas lá para liberar a Carteira de Naturalização!
                    </p>
                  )}
                </div>

                {/* Passport Stamps */}
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200 mb-2">
                    <Stamp className="w-3.5 h-3.5 text-emerald-400" />
                    Carimbos no Passaporte ({passport.stamps.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {passport.stamps.map((st) => (
                      <div
                        key={st.id}
                        className="p-2.5 rounded-lg bg-[#080e11] border border-white/10 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-bold text-amber-300">
                          <span>
                            {st.countryCode} · {st.countryName}
                          </span>
                          <span className="font-mono-tabular text-slate-400">{st.year}</span>
                        </div>
                        <div className="text-white font-semibold truncate">{st.city}</div>
                        <div className="text-slate-400 truncate">{st.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Passagens, Visitar Estados/Países & Visão 1ª Pessoa */}
            <div className="lg:col-span-7 space-y-5">
              {/* Visitar Estados & Países + Passagem Issuer */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-2xl text-white">
                      Passagens &amp; Viagens pelo Mundo
                    </h2>
                    <p className="text-xs text-slate-400">
                      Emita passagens de avião para Mundiais/países ou de ônibus para visitar estados, e embarque em 1ª pessoa.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {onVisitStates && (
                      <button
                        type="button"
                        onClick={onVisitStates}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        Visitar Estados (Mapa)
                      </button>
                    )}
                    {onVisitCountries && (
                      <button
                        type="button"
                        onClick={onVisitCountries}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Visitar Países (Globo 3D)
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Flight Ticket Box */}
                  <div className="p-4 rounded-xl bg-[#080e11] border border-sky-400/30 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300 uppercase">
                      <Plane className="w-4 h-4" />
                      Passagem Aérea (Mundial &amp; Países)
                    </div>
                    <select
                      value={visitCountryCode}
                      onChange={(e) => setVisitCountryCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                    >
                      {NATIONALITY_CATALOG.map((nat) => (
                        <option key={nat.code} value={nat.code}>
                          {nat.name} ({nat.capital}) — {nat.continent}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const dest = resolveNationalityEntry(visitCountryCode);
                        const { nextState, ticket } = issueTravelTicketAndStamp({
                          state: ensuredCareer,
                          originClub: activeClub,
                          destinationCity: dest.capital,
                          destinationCountry: dest.name,
                          destinationCountryCode: dest.code,
                          purpose: 'Mundial 26 / Visita Internacional',
                          competitionShort: 'Mundial 26',
                          transportMode: 'aviao',
                        });
                        onUpdatePlayerCareer(nextState);
                        openPovScene('airplane', {
                          origin: activeClub.city,
                          destination: `${dest.capital} (${dest.name})`,
                          ticketCode: ticket.code,
                        });
                      }}
                      className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Emitir Passagem e Embarcar no Avião (1ª Pessoa)
                    </button>
                  </div>

                  {/* Bus Ticket Box */}
                  <div className="p-4 rounded-xl bg-[#080e11] border border-emerald-400/30 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300 uppercase">
                      <Bus className="w-4 h-4" />
                      Passagem Rodoviária (Visitar Estados)
                    </div>
                    <select
                      value={visitStateCode}
                      onChange={(e) => setVisitStateCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                    >
                      {BRAZIL_STATES_WORLD.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.name} ({st.code}) · {st.capital}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const st =
                          BRAZIL_STATES_WORLD.find((s) => s.code === visitStateCode) ??
                          BRAZIL_STATES_WORLD[0];
                        const { nextState, ticket } = issueTravelTicketAndStamp({
                          state: ensuredCareer,
                          originClub: activeClub,
                          destinationCity: st.capital,
                          destinationCountry: 'Brasil',
                          destinationCountryCode: 'BRA',
                          destinationState: st.code,
                          purpose: `Visita Interestadual · ${st.name}`,
                          competitionShort: 'Estaduais',
                          transportMode: 'onibus',
                        });
                        onUpdatePlayerCareer(nextState);
                        openPovScene('bus', {
                          origin: activeClub.city,
                          destination: `${st.capital} (${st.code})`,
                          ticketCode: ticket.code,
                        });
                      }}
                      className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Emitir Passagem e Viajar de Ônibus (1ª Pessoa)
                    </button>
                  </div>
                </div>
              </div>

              {/* 5 Real-Life First-Person Scenes */}
              <div className="bg-[#0d1519] border border-amber-400/25 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                    <Eye className="w-5 h-5 text-amber-400" />
                    Rotina do Atleta em 1ª Pessoa (3D Realista)
                  </h3>
                  <span className="text-[11px] text-slate-400">Olhe 360° em cada momento</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      ['airplane', Plane, 'No Avião'],
                      ['bus', Bus, 'No Ônibus'],
                      ['tunnel', Footprints, 'Indo p/ Campo'],
                      ['locker_halftime', Shield, 'Vestiário Intervalo'],
                      ['locker_fulltime', Trophy, 'Vestiário Fim Jogo'],
                    ] as [FirstPersonSceneMode, typeof Plane, string][]
                  ).map(([sId, Icon, label]) => (
                    <button
                      key={sId}
                      type="button"
                      onClick={() => openPovScene(sId)}
                      className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-[#080e11] hover:bg-amber-400/15 border border-white/10 hover:border-amber-400/50 text-xs font-bold text-slate-100 cursor-pointer text-center"
                    >
                      <Icon className="w-4 h-4 text-amber-300" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Issued Tickets List */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-sky-400" />
                  Passagens Emitidas ({passport.tickets.length})
                </h3>
                {passport.tickets.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhuma passagem emitida ainda. Emita acima para viajar de avião ou ônibus ou jogue uma partida fora de casa.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {passport.tickets.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-bold text-white">
                            {t.transportMode === 'aviao' ? (
                              <Plane className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <Bus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            )}
                            <span className="font-mono-tabular text-amber-300">{t.code}</span>
                            <span className="truncate">
                              {t.originCity} → {t.destinationCity} ({t.destinationCountry})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {t.purpose} · Assento {t.seat} · {t.gateOrPlatform}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openPovScene(t.transportMode === 'aviao' ? 'airplane' : 'bus', {
                              origin: t.originCity,
                              destination: t.destinationCity,
                              ticketCode: t.code,
                            })
                          }
                          className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
                        >
                          Ver em 1ª Pessoa
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'treino' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Radar do Atleta</h2>
                  <p className="text-xs text-slate-400">
                    OVR {playerOvr} · XP {playerCareer.xp}/{PLAYER_CAREER_XP_PER_POINT} ({xpPct}%)
                  </p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 font-mono-tabular font-bold text-xs">
                  {playerCareer.attributePoints} PT disponíveis
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-amber-400 transition-all" style={{ width: `${xpPct}%` }} />
              </div>

              <div className="rounded-xl bg-[#080e11] border border-white/10 p-3 flex justify-center">
                <PlayerRadarChart
                  player={{
                    rating: playerOvr,
                    pace: playerCareer.player.attributes.pace,
                    shooting: playerCareer.player.attributes.shooting,
                    passing: playerCareer.player.attributes.passing,
                    dribbling: playerCareer.player.attributes.dribbling,
                    defending: playerCareer.player.attributes.defending,
                    physical: playerCareer.player.attributes.physical,
                  }}
                  accentColor={activeClub.colors.primary || '#fbbf24'}
                  size={230}
                />
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    ['pace', 'Velocidade (VEL)'],
                    ['shooting', 'Finalização (CHU)'],
                    ['passing', 'Passe (PAS)'],
                    ['dribbling', 'Drible (DRI)'],
                    ['defending', 'Defesa (DEF)'],
                    ['physical', 'Físico (FÍS)'],
                  ] as [PlayerAttributeKey, string][]
                ).map(([key, label]) => {
                  const val = playerCareer.player.attributes[key];
                  return (
                    <div key={key} className="flex items-center gap-3 text-xs">
                      <div className="w-32 text-slate-300">{label}</div>
                      <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-400" style={{ width: `${val}%` }} />
                      </div>
                      <span className="w-7 text-right font-mono-tabular font-bold text-white">{val}</span>
                      <button
                        type="button"
                        disabled={playerCareer.attributePoints <= 0 || val >= 98}
                        onClick={() => onUpdatePlayerCareer(upgradePlayerAttribute(playerCareer, key))}
                        className="px-2 py-1 rounded bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                      >
                        +1
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Centro de Treinamento Individual</h2>
                  <p className="text-xs text-slate-400">
                    Escolha um fundamento para treinar (+115 XP, confiança do técnico e chance de evoluir atributo direto).
                  </p>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-[#080e11] border border-white/10 text-xs">
                  Fôlego: <strong className="text-emerald-400">{playerCareer.energy}%</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['finalizacao', 'Treino de Finalização', 'Aprimora chutes colocados, força e oportunismo na área.', Flame],
                    ['velocidade', 'Explosão & Piques Curtos', 'Aceleração em contra-ataques e ultrapassagens.', Zap],
                    ['passe', 'Visão & Passes em Profundidade', 'Precisão no último passe e lançamentos.', Sparkles],
                    ['drible', 'Condução & 1 contra 1', 'Dribles curtos, fintas e domínio sob pressão.', Star],
                    ['defesa', 'Desarme & Posicionamento', 'Interceptação, leitura defensiva e jogo aéreo.', Shield],
                    ['fisico', 'Resistência & Força Corporal', 'Suportar disputa física durante 90 minutos.', Dumbbell],
                  ] as const
                ).map(([focus, title, desc, Icon]) => (
                  <button
                    key={focus}
                    type="button"
                    disabled={playerCareer.energy < 20}
                    onClick={() => onUpdatePlayerCareer(runPlayerTrainingSession(playerCareer, focus as PlayerTrainingFocus))}
                    className="text-left p-4 rounded-xl bg-[#080e11] hover:bg-emerald-500/10 disabled:opacity-45 border border-white/10 hover:border-emerald-400/40 transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-white flex items-center gap-2">
                        <Icon className="w-4 h-4 text-amber-400" />
                        {title}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-300">-18% fôlego</span>
                    </div>
                    <p className="text-xs text-slate-400">{desc}</p>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Precisa recuperar fôlego antes do próximo jogo? Faça uma sessão de recuperação no DM.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlayerCareer({
                      ...playerCareer,
                      energy: Math.min(100, playerCareer.energy + 30),
                    })
                  }
                  className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-300 font-bold text-xs cursor-pointer"
                >
                  Recuperar +30% Fôlego
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'mercado' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Propostas de Transferência</h2>
                  <p className="text-xs text-slate-400">
                    Clubes do Brasil e do mundo acompanham suas atuações em campo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlayerCareer({
                      ...playerCareer,
                      transferOffers: generatePlayerCareerOffers(
                        playerCareer.player,
                        activeClub,
                        playerCareer.seasonStats.avgRating,
                        playerCareer.age
                      ),
                    })
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Atualizar Propostas
                </button>
              </div>

              <div className="space-y-3">
                {playerCareer.transferOffers.map((offer) => {
                  const targetClub = CLUBS_BY_ID[offer.clubId];
                  if (!targetClub) return null;
                  return (
                    <div
                      key={offer.id}
                      className="p-4 rounded-xl bg-[#080e11] border border-white/10 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest club={targetClub} size={42} />
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-white truncate">
                            {targetClub.name} ({targetClub.countryName ?? targetClub.state})
                          </div>
                          <div className="text-xs text-emerald-400 font-semibold">
                            {formatClubDivisionLabel(targetClub)} · Papel: {offer.role} · OVR {targetClub.rating.ovr}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{offer.reason}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right text-xs">
                          <div className="font-mono-tabular font-bold text-amber-300">
                            R$ {offer.wageThousands}k/mês
                          </div>
                          <div className="text-slate-400">{offer.contractYears} anos</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpdatePlayerCareer(acceptPlayerTransferOffer(playerCareer, offer))}
                          className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                        >
                          Assinar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="font-display font-bold text-xl text-white">Status Contratual & Moral</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="text-slate-400">Salário Atual</div>
                    <div className="text-base font-extrabold text-emerald-400 font-mono-tabular">
                      R$ {playerCareer.wageThousands}k/mês
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="text-slate-400">Contrato Restante</div>
                    <div className="text-base font-extrabold text-white font-mono-tabular">
                      {playerCareer.contractYearsLeft} ano(s)
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Confiança do Técnico ({playerCareer.squadRole})</span>
                    <span className="font-bold text-emerald-400">{playerCareer.coachTrust}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-400" style={{ width: `${playerCareer.coachTrust}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Popularidade com a Torcida</span>
                    <span className="font-bold text-amber-300">{playerCareer.fanPopularity}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${playerCareer.fanPopularity}%` }} />
                  </div>
                </div>
              </div>

              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  Seleção & Copa do Mundo
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="text-slate-400">Jogos pela Seleção</div>
                    <div className="text-xl font-extrabold text-white font-mono-tabular">
                      {playerCareer.careerTotals.nationalTeamCaps}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="text-slate-400">Gols pela Seleção</div>
                    <div className="text-xl font-extrabold text-amber-300 font-mono-tabular">
                      {playerCareer.careerTotals.nationalTeamGoals}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Mantenha OVR ≥ 77 e nota média ≥ 6.9 para garantir convocações regulares nas Datas FIFA rumo à Copa do Mundo!
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'estatisticas' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="font-display font-bold text-2xl text-white">Totais da Carreira</h2>
              {[
                ['Jogos Oficiais', playerCareer.careerTotals.matches],
                ['Gols Marcados', playerCareer.careerTotals.goals],
                ['Assistências', playerCareer.careerTotals.assists],
                ['Craque do Jogo (MOTM)', playerCareer.careerTotals.motmCount],
                ['Títulos Conquistados', playerCareer.careerTotals.titles],
                ['Seleção (Jogos / Gols)', `${playerCareer.careerTotals.nationalTeamCaps} / ${playerCareer.careerTotals.nationalTeamGoals}`],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                >
                  <span className="text-slate-300">{label}</span>
                  <span className="font-mono-tabular font-extrabold text-amber-300 text-sm">{val}</span>
                </div>
              ))}
            </div>

            <div className="lg:col-span-8 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <h2 className="font-display font-bold text-2xl text-white mb-4">
                Histórico de Partidas ({playerCareer.matchHistory.length})
              </h2>
              {playerCareer.matchHistory.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Jogue ou simule sua primeira partida na aba Temporada para registrar suas notas e gols.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-[#0d1519]">
                      <tr className="text-slate-400 border-b border-white/10">
                        <th className="py-2 text-left">Comp / Rd</th>
                        <th className="py-2 text-left">Adversário</th>
                        <th className="py-2 text-center">Placar</th>
                        <th className="py-2 text-right">G</th>
                        <th className="py-2 text-right">A</th>
                        <th className="py-2 text-right">Chutes</th>
                        <th className="py-2 text-right">Nota</th>
                      </tr>
                    </thead>
                    <tbody>
                      {playerCareer.matchHistory.map((m) => (
                        <tr key={m.id} className="border-b border-white/5 text-slate-200">
                          <td className="py-2 text-slate-400">
                            {m.competitionName} R{m.round}
                          </td>
                          <td className="py-2 font-semibold">
                            {m.isHome ? 'vs' : '@'} {m.opponentShort}
                          </td>
                          <td className="py-2 text-center font-mono-tabular font-bold">
                            {m.teamGoals} x {m.opponentGoals}
                          </td>
                          <td className="py-2 text-right font-mono-tabular text-emerald-400 font-bold">
                            {m.playerGoals}
                          </td>
                          <td className="py-2 text-right font-mono-tabular text-amber-300">{m.playerAssists}</td>
                          <td className="py-2 text-right font-mono-tabular">{m.playerShots}</td>
                          <td className="py-2 text-right font-mono-tabular font-bold">
                            <span className={m.manOfTheMatch ? 'text-amber-300' : 'text-white'}>
                              {m.matchRating.toFixed(1)} {m.manOfTheMatch ? '★' : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'trofeus' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  Galeria de Troféus ({playerCareer.trophies.length})
                </h2>
                {onOpenMuseum && (
                  <button
                    type="button"
                    onClick={() => onOpenMuseum(playerCareer.clubId)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    Museu 3D
                  </button>
                )}
              </div>

              {playerCareer.trophies.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Ainda sem títulos nesta carreira de jogador. Conquiste estaduais, acessos ou ligas nacionais!
                </p>
              ) : (
                <div className="space-y-3">
                  <Trophy3DViewer
                    competitionName={playerCareer.trophies[0].competitionName}
                    shortCompetition={playerCareer.trophies[0].competitionName.slice(0, 18)}
                    clubShortName={activeClub.shortName}
                    year={playerCareer.trophies[0].seasonYear}
                    tier={playerCareer.trophies[0].competitionName.toLowerCase().includes('estadual') ? 'estadual' : 'nacional'}
                    accentColor={activeClub.colors.primary}
                    secondaryColor={activeClub.colors.secondary}
                    heightClass="h-[220px]"
                    compact
                    ceremonyMode
                  />
                  <div className="space-y-2">
                    {playerCareer.trophies.map((tr, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3.5 rounded-lg bg-amber-400/10 border border-amber-400/25 text-xs"
                      >
                        <div>
                          <div className="font-bold text-amber-300">{tr.competitionName}</div>
                          <div className="text-slate-200">{tr.clubName}</div>
                        </div>
                        <span className="font-mono-tabular font-bold text-white">{tr.seasonYear}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-emerald-400" />
                Imprensa & Notícias
              </h2>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {playerCareer.news.map((n) => (
                  <div key={n.id} className="p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs">
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span className="font-bold text-amber-400">{n.source}</span>
                      <span>{n.timestamp}</span>
                    </div>
                    <div className="font-bold text-white">{n.headline}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{n.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <FirstPersonExperienceModal
        open={povOpen}
        initialMode={povMode}
        club={activeClub}
        opponentClub={fixtureOppClub}
        playerName={playerCareer.player.name}
        playerSkinTone={playerCareer.player.skinTone}
        playerNumber={playerCareer.player.number}
        homeGoals={playerCareer.matchHistory[0]?.teamGoals ?? 2}
        awayGoals={playerCareer.matchHistory[0]?.opponentGoals ?? 1}
        isUserHome={playerCareer.matchHistory[0]?.isHome ?? true}
        originLabel={povOrigin}
        destinationLabel={povDestination}
        ticketCode={povTicketCode}
        passportNumber={passport.passportNumber}
        birthCountryName={natStatus.birthCountryName}
        sportsNationalityName={natStatus.sportsCountryName}
        onClose={() => setPovOpen(false)}
      />

      <PressAndBoardModal
        open={Boolean(pressBoardModal?.open)}
        payload={pressBoardModal?.payload ?? null}
        initialRoom={pressBoardModal?.room ?? 'press'}
        playerName={playerCareer.player.name}
        currentMorale={ensuredCareer.fanPopularity}
        currentBoardConfidence={ensuredCareer.coachTrust}
        currentChemistry={Math.min(100, Math.round((ensuredCareer.coachTrust + ensuredCareer.fanPopularity) / 2))}
        confirmLabel={
          pressBoardModal?.launchMatchAfterSimMode !== null &&
          pressBoardModal?.launchMatchAfterSimMode !== undefined
            ? 'Aplicar e Entrar em Campo'
            : undefined
        }
        skipLabel={
          pressBoardModal?.launchMatchAfterSimMode !== null &&
          pressBoardModal?.launchMatchAfterSimMode !== undefined
            ? 'Pular para o Jogo'
            : 'Fechar'
        }
        onComplete={(summary: PressBoardOutcomeSummary) => {
          if (!pressBoardModal) return;
          const nextState = applyPressBoardSummaryToPlayerCareer({
            state: ensuredCareer,
            club: activeClub,
            summary,
          });
          onUpdatePlayerCareer(nextState);
          if (pressBoardModal.briefingKey) {
            setBriefedKeys((prev) => [...prev, pressBoardModal.briefingKey!]);
          }
          const pendingSim = pressBoardModal.launchMatchAfterSimMode;
          setPressBoardModal(null);
          if (pendingSim !== null && pendingSim !== undefined) {
            launchPlayerMatchNow(nextState, pendingSim);
          }
        }}
        onSkip={() => {
          if (!pressBoardModal) return;
          const pendingSim = pressBoardModal.launchMatchAfterSimMode;
          if (pressBoardModal.briefingKey) {
            setBriefedKeys((prev) => [...prev, pressBoardModal.briefingKey!]);
          }
          setPressBoardModal(null);
          if (pendingSim !== null && pendingSim !== undefined) {
            launchPlayerMatchNow(ensuredCareer, pendingSim);
          }
        }}
      />
      {playerCareer.seasonState.championId && CLUBS_BY_ID[playerCareer.seasonState.championId] && activeComp && (
        <AwardCeremonyModal
          open={
            awardCeremonyOpen ||
            (playerCareer.seasonState.championId === playerCareer.clubId &&
              celebratedSeasonKey !== `${playerCareer.seasonYear}-${playerCareer.phase}-${playerCareer.seasonState.championId}`)
          }
          championClub={CLUBS_BY_ID[playerCareer.seasonState.championId]}
          competitionName={activeComp.name}
          shortCompetition={activeComp.shortName}
          year={playerCareer.seasonYear}
          tier={playerCareer.phase === 'estadual' ? 'estadual' : 'nacional'}
          playerHighlightName={playerCareer.player.name}
          onOpenMuseum={onOpenMuseum}
          onClose={() => {
            setAwardCeremonyOpen(false);
            setCelebratedSeasonKey(`${playerCareer.seasonYear}-${playerCareer.phase}-${playerCareer.seasonState.championId}`);
          }}
        />
      )}
      {setPieceTraining && activeComp && userFixture && (
        <KnockoutSetPieceTrainingModal
          open
          userClub={activeClub}
          opponentClub={fixtureOppClub}
          competitionName={activeComp.name}
          roundLabel="Mata-Mata Eliminatório"
          showAutoPromptToggle={setPieceTraining.autoPrompt}
          launchMatchLabel={
            setPieceTraining.autoPrompt ? 'Ir Direto para a Partida em 3D' : 'Jogar em 3D'
          }
          onLaunchMatch={() => handlePlayPlayerMatch(false, true)}
          onClose={() => setSetPieceTraining(null)}
        />
      )}
    </div>
  );
};

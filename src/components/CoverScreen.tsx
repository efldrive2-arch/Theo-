import React, { useEffect } from 'react';
import {
  Play,
  Trophy,
  Briefcase,
  Globe,
  UserPlus,
  Building2,
  Newspaper,
  MapPin,
  Music,
  Cpu,
  Compass,
  Landmark,
  Settings,
  User,
  UserCheck,
  Gamepad2,
  Target,
  Palette,
  GraduationCap,
  Crown,
} from 'lucide-react';
import { useLanguage } from '../data/i18n';
import { CONSOLE_PRODUCTS_BY_ID } from '../data/consoleStoreUtils';
import { ConsoleModelId } from '../types/football';

export type MainHubDestination =
  | 'quick_match'
  | 'world_map'
  | 'competitions'
  | 'world_cup'
  | 'career'
  | 'player_career'
  | 'president_career'
  | 'simulation'
  | 'ultimate_team'
  | 'console_store'
  | 'open_world'
  | 'open_world_places'
  | 'arcade'
  | 'multiplayer'
  | 'player_creator'
  | 'coach_creator'
  | 'stadium_editor'
  | 'club_customizer'
  | 'news'
  | 'stadium_map'
  | 'trophy_museum'
  | 'training'
  | 'settings';

interface CoverScreenProps {
  onQuickPlay: () => void;
  onNavigate: (dest: MainHubDestination) => void;
  onOpenAnthems?: () => void;
  onReplayIntro?: () => void;
  onOpenTutorial?: () => void;
  equippedConsole?: ConsoleModelId | null;
  disableShortcuts?: boolean;
}

export const CoverScreen: React.FC<CoverScreenProps> = ({
  onQuickPlay,
  onNavigate,
  onOpenAnthems,
  onReplayIntro,
  onOpenTutorial,
  equippedConsole = null,
  disableShortcuts = false,
}) => {
  const { t, option } = useLanguage();

  useEffect(() => {
    if (disableShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onQuickPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onQuickPlay, disableShortcuts]);

  return (
    <div className="relative w-full min-h-screen overflow-y-auto bg-[#050907] text-slate-50">
      {/* Photorealistic Cover Key Art Backdrop (fixed so scrolling works cleanly on any viewport) */}
      <img
        src="/src/assets/images/fsm_br_cover_stadium_1795477265279.jpg"
        alt="Mundial 26 stadium lights"
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover object-center scale-[1.02] pointer-events-none"
      />

      {/* Measured contrast scrim protecting left third for cover typography */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(5, 9, 7, 0.94) 0%, rgba(5, 9, 7, 0.78) 44%, rgba(5, 9, 7, 0.32) 74%, rgba(5, 9, 7, 0.50) 100%)',
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(5, 9, 7, 0.35) 0%, rgba(5, 9, 7, 0) 35%, rgba(5, 9, 7, 0.90) 100%)',
        }}
      />

      {/* Cover Content */}
      <div className="relative z-10 min-h-screen max-w-7xl mx-auto px-6 md:px-12 py-6 md:py-8 flex flex-col justify-between gap-8">
        {/* Top Metadata + Quick Language/Settings Trigger */}
        <div
          className="animate-menu-reveal flex flex-wrap items-center justify-between gap-3 text-xs tracking-wider text-slate-300/90 font-medium"
          style={{ animationDelay: '20ms' }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-amber-400 font-semibold">{t.coverTopBadge}</span>
            <span aria-hidden="true">·</span>
            <span>{t.coverTopContinents}</span>
            <span aria-hidden="true">·</span>
            <span>{t.coverTopCompetitions}</span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="hidden sm:inline text-slate-400 font-mono-tabular">{t.coverEngineTag}</span>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-[transform,background-color] duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer shadow"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Tutorial · Como Jogar</span>
              </button>
            )}
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-amber-400/35 text-amber-300 text-xs font-bold transition-[transform,background-color,border-color] duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Abertura Mundial 26</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/15 text-slate-200 text-xs font-semibold transition-[transform,background-color,border-color] duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t.modeSettings}</span>
              <span className="font-mono-tabular text-emerald-300">({option.shortTag})</span>
            </button>
          </div>
        </div>

        {/* Center-Left Hero Cover Lockup: "MUNDIAL 26" */}
        <div className="max-w-2xl my-auto">
          <div className="animate-menu-reveal" style={{ animationDelay: '60ms' }}>
          <svg
            viewBox="0 0 600 185"
            className="w-full max-w-[520px] h-auto mb-5 drop-shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            aria-label="Mundial 26"
          >
            <defs>
              <linearGradient id="fsmGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="55%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id="fsmEmerald" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>

            {/* World Shield Emblem Behind Lockup */}
            <path
              d="M14,22 L76,22 L72,62 C68,82 45,94 45,94 C45,94 22,82 18,62 Z"
              fill="url(#fsmEmerald)"
              stroke="url(#fsmGold)"
              strokeWidth="3.5"
            />
            <circle cx="45" cy="53" r="18" fill="#0b2347" stroke="url(#fsmGold)" strokeWidth="2" />
            <ellipse cx="45" cy="53" rx="8" ry="17" fill="none" stroke="#34d399" strokeWidth="1.6" />
            <line x1="27" y1="53" x2="63" y2="53" stroke="#34d399" strokeWidth="1.6" />

            {/* Bold Athletic Wordmark: MUNDIAL 26 */}
            <text
              x="94"
              y="92"
              fill="#ffffff"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="94"
              letterSpacing="-1.5"
            >
              MUNDIAL
            </text>
            <text
              x="440"
              y="92"
              fill="url(#fsmGold)"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="94"
              letterSpacing="-1"
            >
              26
            </text>

            {/* Sub-bar */}
            <rect x="96" y="110" width="380" height="4" rx="2" fill="url(#fsmEmerald)" />
            <text
              x="96"
              y="142"
              fill="#e2e8f0"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              fontSize="16"
              letterSpacing="3.4"
            >
              {t.coverTagline}
            </text>
          </svg>

          <p className="text-slate-200/90 text-base md:text-lg leading-relaxed max-w-xl mb-7">
            {t.coverDescription}
          </p>
          </div>

          {/* Primary Start CTA */}
          <div
            className="animate-menu-reveal flex flex-wrap items-center gap-3 mb-6"
            style={{ animationDelay: '105ms' }}
          >
            <button
              onClick={onQuickPlay}
              className="flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base tracking-wide transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-emerald-950/50"
            >
              <Play className="w-5 h-5 fill-current" />
              {t.ctaQuickPlay}
            </button>

            <button
              onClick={() => onNavigate('ultimate_team')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-lg bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:brightness-105 text-slate-950 font-black text-sm tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-amber-950/50"
            >
              <Trophy className="w-4 h-4" />
              Ultimate Team 26
            </button>

            <button
              onClick={() => onNavigate('console_store')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#111b17] hover:bg-[#192822] border border-sky-400/50 text-sky-200 font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-4 h-4 text-sky-400" />
              {equippedConsole
                ? `${CONSOLE_PRODUCTS_BY_ID[equippedConsole].name} · Loja`
                : 'Loja de Consoles'}
            </button>

            <button
              onClick={() => onNavigate('world_cup')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/60 text-amber-200 font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              Copa do Mundo
            </button>

            <button
              onClick={() => onNavigate('competitions')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#111b17] hover:bg-[#192822] border border-amber-400/50 text-amber-300 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              {t.ctaChampionships}
            </button>

            <button
              onClick={() => onNavigate('simulation')}
              className="flex items-center gap-2 px-5 py-3.5 rounded-lg bg-[#111b17] hover:bg-[#192822] border border-white/15 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cpu className="w-4 h-4 text-emerald-400" />
              {t.ctaSimulation}
            </button>

            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#0e1f18] hover:bg-[#152d23] border border-emerald-400/60 text-emerald-200 font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <GraduationCap className="w-4 h-4 text-emerald-400" />
                Tutorial em Campo
              </button>
            )}

            {onOpenAnthems && (
              <button
                onClick={onOpenAnthems}
                className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#111b17] hover:bg-[#192822] border border-emerald-400/35 text-emerald-300 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Music className="w-4 h-4 text-emerald-400" />
                {t.ctaAnthems}
              </button>
            )}
          </div>

          {/* Highlighted Customization & Civic World Strip (Player FC Mobile, Coach 3D, Vote, Favelas) */}
          <div
            className="animate-menu-reveal grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-2xl mb-3"
            style={{ animationDelay: '150ms' }}
          >
            <button
              onClick={() => onNavigate('player_creator')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/55 text-left transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-emerald-200 truncate">
                  {t.modeCreatePlayer}
                </div>
                <div className="text-[10px] text-emerald-300/80 truncate">Novo &amp; Elenco</div>
              </div>
            </button>

            <button
              onClick={() => onNavigate('coach_creator')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/55 text-left transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-amber-200 truncate">
                  {t.modeCreateCoach}
                </div>
                <div className="text-[10px] text-amber-300/80 truncate">Beira de Campo</div>
              </div>
            </button>

            <button
              onClick={() => onNavigate('arcade')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/65 text-left transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-amber-100 truncate">
                  {t.modeFootballArcade}
                </div>
                <div className="text-[10px] text-amber-200/85 truncate">Quiz, Trunfo &amp; Roleta</div>
              </div>
            </button>

            <button
              onClick={() => onNavigate('open_world_places')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/55 text-left transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-sky-100 truncate">
                  {t.modePlacesFavelas}
                </div>
                <div className="text-[10px] text-sky-300/80 truncate">Brasil &amp; Mundo</div>
              </div>
            </button>
          </div>

          {/* Secondary Feature Mode Grid */}
          <div
            className="animate-menu-reveal grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-2xl [&>button]:transition-[transform,background-color,border-color] [&>button]:duration-150 [&>button:hover]:-translate-y-0.5 [&>button:active]:translate-y-0"
            style={{ animationDelay: '190ms' }}
          >
            <button
              onClick={() => onNavigate('world_map')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-emerald-400/35 text-left transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-emerald-200 whitespace-nowrap">{t.modeWorldMap}</span>
            </button>

            <button
              onClick={() => onNavigate('career')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Briefcase className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeCareer}</span>
            </button>

            <button
              onClick={() => onNavigate('player_career')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-amber-400/45 text-left transition-colors cursor-pointer"
            >
              <User className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-amber-200 whitespace-nowrap">{t.modePlayerCareer}</span>
            </button>

            <button
              onClick={() => onNavigate('president_career')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-emerald-400/45 text-left transition-colors cursor-pointer"
            >
              <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-semibold text-emerald-100 whitespace-nowrap">{t.modePresidentCareer}</span>
            </button>

            <button
              onClick={() => onNavigate('trophy_museum')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-amber-400/40 text-left transition-colors cursor-pointer"
            >
              <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-amber-200 whitespace-nowrap">{t.modeMuseum}</span>
            </button>

            <button
              onClick={() => onNavigate('multiplayer')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeMultiplayer}</span>
            </button>

            <button
              onClick={() => onNavigate('news')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Newspaper className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeNews}</span>
            </button>

            <button
              onClick={() => onNavigate('stadium_editor')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeStadiumEditor}</span>
            </button>

            <button
              onClick={() => onNavigate('club_customizer')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-amber-400/35 text-left transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-semibold text-amber-200 whitespace-nowrap">{t.modeClubCustomizer}</span>
            </button>

            <button
              onClick={() => onNavigate('open_world')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeCampus3D}</span>
            </button>

            <button
              onClick={() => onNavigate('stadium_map')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{t.modeStadiumMap}</span>
            </button>

            <button
              onClick={() => onNavigate('training')}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-emerald-400/45 text-left transition-colors cursor-pointer"
            >
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-emerald-200 whitespace-nowrap">{t.modeTraining}</span>
            </button>

            <button
              onClick={() => onNavigate('settings')}
              className="col-span-2 sm:col-span-3 flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0d1612]/90 hover:bg-[#16241d] border border-sky-400/35 text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs font-semibold text-sky-200 whitespace-nowrap">{t.modeSettings}</span>
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-emerald-300">
                {option.nativeName} ({option.shortTag})
              </span>
            </button>
          </div>
        </div>

        {/* Single flat control-hint line */}
        <div
          className="animate-menu-reveal flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400 border-t border-white/10 pt-4"
          style={{ animationDelay: '220ms' }}
        >
          <span>{t.coverControlsHint}</span>
          <span className="text-slate-500">{t.coverEnterHint}</span>
        </div>
      </div>
    </div>
  );
};

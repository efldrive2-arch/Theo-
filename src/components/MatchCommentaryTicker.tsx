import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Flag,
  Flame,
  MessageSquare,
  Mic,
  Minimize2,
  Shield,
  Target,
  Trophy,
} from 'lucide-react';
import { CommentaryLine } from '../types/football';

export type TickerFilter = 'all' | 'chances' | 'discipline' | 'tactics';

export interface MatchCommentaryTickerProps {
  feed: CommentaryLine[];
  accentColor: string;
  narratorSpeaking?: boolean;
  stats: {
    homePossession: number;
    awayPossession: number;
    homeShots: number;
    awayShots: number;
    homeFouls: number;
    awayFouls: number;
    homeCorners: number;
    awayCorners: number;
  };
  matchDurationMinutes: number;
  homeClubShort: string;
  awayClubShort: string;
  /** Offset upward when virtual touch controls or extra banners are visible */
  bottomOffsetClass?: string;
}

interface EventVisualMeta {
  label: string;
  textClass: string;
  accentHex: string;
  flashBgClass: string;
  cardColor?: 'yellow' | 'red';
}

function getEventVisualMeta(type: CommentaryLine['type']): EventVisualMeta {
  switch (type) {
    case 'goal':
      return {
        label: 'GOL',
        textClass: 'text-amber-300',
        accentHex: '#f59e0b',
        flashBgClass: 'bg-[#211906]',
      };
    case 'shot_on_target':
      return {
        label: 'NO ALVO',
        textClass: 'text-emerald-300',
        accentHex: '#10b981',
        flashBgClass: 'bg-[#0b1f18]',
      };
    case 'shot':
      return {
        label: 'CHUTE',
        textClass: 'text-sky-300',
        accentHex: '#38bdf8',
        flashBgClass: 'bg-[#091a24]',
      };
    case 'save':
      return {
        label: 'DEFESA',
        textClass: 'text-emerald-300',
        accentHex: '#34d399',
        flashBgClass: 'bg-[#0a1e18]',
      };
    case 'corner':
      return {
        label: 'ESCANTEIO',
        textClass: 'text-sky-300',
        accentHex: '#38bdf8',
        flashBgClass: 'bg-[#091922]',
      };
    case 'foul':
      return {
        label: 'FALTA',
        textClass: 'text-orange-300',
        accentHex: '#f97316',
        flashBgClass: 'bg-[#211308]',
      };
    case 'yellow_card':
      return {
        label: 'AMARELO',
        textClass: 'text-amber-300',
        accentHex: '#fbbf24',
        flashBgClass: 'bg-[#221a06]',
        cardColor: 'yellow',
      };
    case 'red_card':
      return {
        label: 'VERMELHO',
        textClass: 'text-rose-300',
        accentHex: '#f43f5e',
        flashBgClass: 'bg-[#240b11]',
        cardColor: 'red',
      };
    case 'card':
      return {
        label: 'CARTÃO',
        textClass: 'text-rose-300',
        accentHex: '#f43f5e',
        flashBgClass: 'bg-[#220d12]',
      };
    case 'tackle':
      return {
        label: 'DESARME',
        textClass: 'text-teal-300',
        accentHex: '#14b8a6',
        flashBgClass: 'bg-[#081b19]',
      };
    case 'sub':
      return {
        label: 'SUB',
        textClass: 'text-violet-300',
        accentHex: '#a78bfa',
        flashBgClass: 'bg-[#171127]',
      };
    case 'tactics':
      return {
        label: 'TÁTICA',
        textClass: 'text-indigo-300',
        accentHex: '#818cf8',
        flashBgClass: 'bg-[#11152b]',
      };
    case 'chant':
      return {
        label: 'TORCIDA',
        textClass: 'text-orange-300',
        accentHex: '#fb923c',
        flashBgClass: 'bg-[#1f130a]',
      };
    default:
      return {
        label: 'LANCE',
        textClass: 'text-slate-300',
        accentHex: '#10b981',
        flashBgClass: 'bg-[#0a1511]',
      };
  }
}

function renderEventIcon(meta: EventVisualMeta, type: CommentaryLine['type']) {
  if (meta.cardColor) {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-3 rounded-[1px] shrink-0 ${
          meta.cardColor === 'yellow' ? 'bg-amber-400' : 'bg-rose-500'
        }`}
      />
    );
  }
  switch (type) {
    case 'goal':
      return <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    case 'shot_on_target':
    case 'shot':
      return <Target className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
    case 'save':
      return <Shield className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
    case 'corner':
      return <Flag className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
    case 'foul':
      return <AlertTriangle className="w-3.5 h-3.5 text-orange-300 shrink-0" />;
    case 'sub':
      return <ArrowLeftRight className="w-3.5 h-3.5 text-violet-300 shrink-0" />;
    case 'tactics':
      return <Compass className="w-3.5 h-3.5 text-indigo-300 shrink-0" />;
    case 'chant':
      return <Flame className="w-3.5 h-3.5 text-orange-300 shrink-0" />;
    default:
      return null;
  }
}

function matchesFilter(line: CommentaryLine, filter: TickerFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'chances') {
    return (
      line.type === 'goal' ||
      line.type === 'shot_on_target' ||
      line.type === 'shot' ||
      line.type === 'save' ||
      line.type === 'corner'
    );
  }
  if (filter === 'discipline') {
    return (
      line.type === 'foul' ||
      line.type === 'yellow_card' ||
      line.type === 'red_card' ||
      line.type === 'card' ||
      line.type === 'tackle'
    );
  }
  return line.type === 'tactics' || line.type === 'sub';
}

export const MatchCommentaryTicker: React.FC<MatchCommentaryTickerProps> = ({
  feed,
  accentColor,
  narratorSpeaking = false,
  stats,
  matchDurationMinutes,
  homeClubShort,
  awayClubShort,
  bottomOffsetClass = 'bottom-3',
}) => {
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<TickerFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFlashing, setIsFlashing] = useState(false);
  const [hovered, setHovered] = useState(false);

  const lastSeenTopIdRef = useRef<string | null>(null);
  const holdUntilRef = useRef<number>(0);

  const rotatingPool = useMemo(() => feed.slice(0, 10), [feed]);
  const filteredFeed = useMemo(
    () => feed.filter((line) => matchesFilter(line, filter)),
    [feed, filter]
  );

  const topId = feed[0]?.id ?? null;

  // Snap instantly to newest event and flash highlight when a real-time event arrives
  useEffect(() => {
    if (!topId) return;
    if (lastSeenTopIdRef.current !== topId) {
      lastSeenTopIdRef.current = topId;
      setActiveIndex(0);
      setIsFlashing(true);
      holdUntilRef.current = Date.now() + 6500;
      const timer = window.setTimeout(() => setIsFlashing(false), 1800);
      return () => window.clearTimeout(timer);
    }
  }, [topId]);

  // Keep activeIndex in bounds when feed length changes
  useEffect(() => {
    if (activeIndex >= rotatingPool.length && rotatingPool.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, rotatingPool.length]);

  // Smoothly cycle through recent events during quiet stretches
  useEffect(() => {
    if (minimized || expanded || hovered || rotatingPool.length <= 1) return;
    const id = window.setInterval(() => {
      if (Date.now() < holdUntilRef.current) return;
      setActiveIndex((prev) => (prev + 1) % rotatingPool.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [minimized, expanded, hovered, rotatingPool.length]);

  if (feed.length === 0) return null;

  const activeLine = rotatingPool[activeIndex] ?? feed[0];
  const meta = getEventVisualMeta(activeLine.type);
  const isShowingNewest = activeIndex === 0;

  if (minimized) {
    return (
      <div className={`fixed ${bottomOffsetClass} left-1/2 -translate-x-1/2 z-20 pointer-events-auto`}>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#060d0a] hover:bg-[#0d1c16] border border-white/15 text-xs font-bold text-slate-100 shadow-2xl cursor-pointer transition-colors"
          title="Restaurar ticker de comentários ao vivo"
        >
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: meta.accentHex }}
          />
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
          <span>Lance a Lance</span>
          <span className="font-mono-tabular text-[10px] text-slate-400">({feed.length})</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`fixed ${bottomOffsetClass} left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-3xl pointer-events-auto flex flex-col gap-1.5`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Expandable Upward Chronological Feed Drawer */}
      {expanded && (
        <div className="rounded-xl bg-[#060d0a] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[42vh]">
          {/* Header with Live Match Telemetry */}
          <div className="px-3.5 py-2 border-b border-white/10 bg-[#0b1612] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-white">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Lance a Lance · Tempo Real</span>
              <span className="text-[10px] font-semibold text-slate-400">
                {homeClubShort} x {awayClubShort}
              </span>
            </div>
            <div className="text-[10px] font-mono-tabular text-slate-300 flex flex-wrap items-center gap-2">
              <span>
                Posse <strong className="text-white">{stats.homePossession}%</strong>-
                <strong className="text-white">{stats.awayPossession}%</strong>
              </span>
              <span className="text-slate-600">|</span>
              <span>
                Chutes <strong className="text-white">{stats.homeShots}</strong>-
                <strong className="text-white">{stats.awayShots}</strong>
              </span>
              <span className="text-slate-600">|</span>
              <span>
                Faltas <strong className="text-white">{stats.homeFouls}</strong>-
                <strong className="text-white">{stats.awayFouls}</strong>
              </span>
              <span className="text-slate-600">|</span>
              <span>
                Esc. <strong className="text-white">{stats.homeCorners}</strong>-
                <strong className="text-white">{stats.awayCorners}</strong>
              </span>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-3 py-1.5 border-b border-white/10 bg-[#08120e] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['all', 'Todos'],
                  ['chances', 'Gols & Chances'],
                  ['discipline', 'Faltas & Cartões'],
                  ['tactics', 'Tática & Subs'],
                ] as [TickerFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    filter === id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[10px] font-mono-tabular text-slate-400">
              {matchDurationMinutes}m partida · {filteredFeed.length} lances
            </span>
          </div>

          {/* Feed Entries */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/8">
            {filteredFeed.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Nenhum evento registrado nesta categoria até agora.
              </div>
            ) : (
              filteredFeed.map((item, idx) => {
                const itemMeta = getEventVisualMeta(item.type);
                return (
                  <div
                    key={item.id}
                    className={`px-3.5 py-2 flex items-start gap-2.5 text-xs transition-colors ${
                      idx === 0 && filter === 'all' ? 'bg-white/[0.04]' : ''
                    }`}
                  >
                    <span
                      className="font-mono-tabular font-extrabold text-[11px] w-10 shrink-0 pt-0.5"
                      style={{ color: accentColor }}
                    >
                      {item.clockLabel ?? `${item.minute}'`}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {renderEventIcon(itemMeta, item.type)}
                          <span
                            className={`text-[10px] font-extrabold tracking-wide ${itemMeta.textClass}`}
                          >
                            {itemMeta.label}
                          </span>
                          {item.teamShort && (
                            <span className="text-[10px] font-semibold text-slate-300 truncate">
                              · {item.teamShort}
                            </span>
                          )}
                          {item.isAi && (
                            <span className="text-[9px] font-extrabold text-amber-300 bg-amber-400/15 px-1 rounded">
                              IA
                            </span>
                          )}
                        </div>
                        {item.gameStateLabel && (
                          <span className="text-[10px] font-mono-tabular text-slate-500 shrink-0">
                            {item.gameStateLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-100 leading-snug">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Main Broadcast Ticker Strip */}
      <div
        className={`rounded-lg border border-white/15 shadow-2xl overflow-hidden flex items-stretch transition-colors duration-300 ${
          isFlashing ? meta.flashBgClass : 'bg-[#060d0a]'
        }`}
      >
        {/* Dynamic Event Color Edge Strip */}
        <div
          className="w-1.5 shrink-0 transition-colors duration-300"
          style={{ backgroundColor: meta.accentHex }}
        />

        {/* Broadcast Live Pill + Minute Clock */}
        <div className="px-2.5 py-2 bg-[#0b1612] border-r border-white/10 flex items-center gap-2 shrink-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isShowingNewest ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: isShowingNewest ? meta.accentHex : '#64748b' }}
            title={isShowingNewest ? 'Último lance ao vivo' : 'Histórico recente'}
          />
          <span
            className="font-mono-tabular text-xs font-extrabold whitespace-nowrap"
            style={{ color: accentColor }}
          >
            {activeLine.clockLabel ?? `${activeLine.minute}'`}
          </span>
        </div>

        {/* Active Ticker Content (Click to Expand Full Feed) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex-1 min-w-0 px-3 py-2 text-left flex items-center gap-2 hover:bg-white/[0.04] cursor-pointer transition-colors"
          title="Clique para abrir ou recolher o histórico completo (Lance a Lance)"
        >
          {narratorSpeaking && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-[9px] font-bold text-emerald-300 shrink-0"
              title="Narração em voz ativa"
            >
              <Mic className="w-2.5 h-2.5" />
              VOZ
            </span>
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            {renderEventIcon(meta, activeLine.type)}
            <span className={`text-[10px] font-extrabold tracking-wider ${meta.textClass}`}>
              {meta.label}
            </span>
            {activeLine.teamShort && (
              <span className="hidden md:inline text-[10px] font-semibold text-slate-400">
                {activeLine.teamShort}
              </span>
            )}
          </div>
          <span aria-hidden="true" className="text-slate-600 shrink-0">
            |
          </span>
          <span
            key={activeLine.id}
            className="text-[11px] sm:text-xs font-medium text-white truncate"
          >
            {activeLine.text}
          </span>
        </button>

        {/* Stepper + Expand + Minimize Controls */}
        <div className="px-1.5 bg-[#09120e] border-l border-white/10 flex items-center gap-0.5 shrink-0">
          {rotatingPool.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => {
                  holdUntilRef.current = Date.now() + 8000;
                  setActiveIndex((prev) => (prev + 1) % rotatingPool.length);
                }}
                className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                title="Lance anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="hidden sm:inline font-mono-tabular text-[10px] text-slate-500 px-0.5">
                {activeIndex + 1}/{rotatingPool.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  holdUntilRef.current = Date.now() + 8000;
                  setActiveIndex((prev) => (prev - 1 + rotatingPool.length) % rotatingPool.length);
                }}
                className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                title="Próximo lance"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1 rounded hover:bg-white/10 text-emerald-300 cursor-pointer"
            title={expanded ? 'Recolher histórico' : 'Expandir histórico completo'}
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              setMinimized(true);
            }}
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            title="Minimizar ticker"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

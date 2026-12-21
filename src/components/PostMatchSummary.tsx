import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Flame,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Club,
  MatchHeatmapData,
  MatchPlayerPerformance,
  MatchShotEvent,
  MatchStats,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

interface PostMatchSummaryProps {
  homeClub: Club;
  awayClub: Club;
  homeGoals: number;
  awayGoals: number;
  stats: MatchStats;
  playerPerformances?: MatchPlayerPerformance[];
  competitionName: string;
  stadiumName: string;
  broadcastBadge?: string;
  userSide?: 'home' | 'away';
  titleOverride?: string;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  celebrationActionLabel?: string;
  onCelebrationAction?: () => void;
}

type HeatmapFilter = 'both' | 'home' | 'away';
type SummaryTab = 'analytics' | 'shots' | 'players';

/** Deterministic PRNG for clean stat-consistent fallback synthesis when telemetry is unavailable */
function createSeededRng(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function synthesizeHeatmapFromStats(stats: MatchStats, homeClub: Club, awayClub: Club): MatchHeatmapData {
  const cols = 16;
  const rows = 10;
  const homeGrid = new Array(cols * rows).fill(0);
  const awayGrid = new Array(cols * rows).fill(0);

  const possBias = (stats.homePossession - 50) / 50; // -1..1
  const homeShotBias = Math.min(1, stats.homeShots / 14);
  const awayShotBias = Math.min(1, stats.awayShots / 14);
  const rng = createSeededRng(`${homeClub.id}-${awayClub.id}-${stats.homeGoals}-${stats.awayGoals}-${stats.homeShots}`);

  for (let r = 0; r < rows; r++) {
    const zNorm = (r + 0.5) / rows;
    const centerWeight = Math.exp(-Math.pow((zNorm - 0.5) / 0.34, 2));
    const flankBoost = 0.25 * (Math.exp(-Math.pow((zNorm - 0.16) / 0.16, 2)) + Math.exp(-Math.pow((zNorm - 0.84) / 0.16, 2)));

    for (let c = 0; c < cols; c++) {
      const xNorm = (c + 0.5) / cols;
      // Home attacks left -> right (0 -> 1)
      const homeCenterX = 0.52 + possBias * 0.14 + homeShotBias * 0.08;
      const homeMain = Math.exp(-Math.pow((xNorm - homeCenterX) / 0.26, 2)) * (centerWeight + flankBoost);
      const homeBox = Math.exp(-Math.pow((xNorm - 0.86) / 0.11, 2)) * Math.exp(-Math.pow((zNorm - 0.5) / 0.22, 2)) * (0.45 + homeShotBias * 0.7);
      const homeGk = Math.exp(-Math.pow((xNorm - 0.06) / 0.06, 2)) * Math.exp(-Math.pow((zNorm - 0.5) / 0.14, 2)) * 0.55;
      homeGrid[r * cols + c] = Math.max(0.02, (homeMain + homeBox + homeGk) * (0.85 + rng() * 0.3));

      // Away attacks right -> left (1 -> 0)
      const awayCenterX = 0.48 + possBias * 0.14 - awayShotBias * 0.08;
      const awayMain = Math.exp(-Math.pow((xNorm - awayCenterX) / 0.26, 2)) * (centerWeight + flankBoost);
      const awayBox = Math.exp(-Math.pow((xNorm - 0.14) / 0.11, 2)) * Math.exp(-Math.pow((zNorm - 0.5) / 0.22, 2)) * (0.45 + awayShotBias * 0.7);
      const awayGk = Math.exp(-Math.pow((xNorm - 0.94) / 0.06, 2)) * Math.exp(-Math.pow((zNorm - 0.5) / 0.14, 2)) * 0.55;
      awayGrid[r * cols + c] = Math.max(0.02, (awayMain + awayBox + awayGk) * (0.85 + rng() * 0.3));
    }
  }

  return { cols, rows, homeGrid, awayGrid };
}

function synthesizeShotsFromStats(
  stats: MatchStats,
  homeClub: Club,
  awayClub: Club,
  playerPerformances?: MatchPlayerPerformance[]
): MatchShotEvent[] {
  const rng = createSeededRng(`shots-${homeClub.id}-${awayClub.id}-${stats.homeShots}-${stats.awayShots}-${stats.homeGoals}-${stats.awayGoals}`);
  const out: MatchShotEvent[] = [];

  const homeShooters = (playerPerformances ?? [])
    .filter((p) => p.team === 'home' && p.position !== 'GOL')
    .sort((a, b) => b.goals - a.goals || b.shots - a.shots);
  const awayShooters = (playerPerformances ?? [])
    .filter((p) => p.team === 'away' && p.position !== 'GOL')
    .sort((a, b) => b.goals - a.goals || b.shots - a.shots);

  const buildTeamShots = (
    team: 'home' | 'away',
    totalShots: number,
    onTargetCount: number,
    goalsCount: number,
    club: Club,
    pool: MatchPlayerPerformance[]
  ) => {
    const safeTotal = Math.max(totalShots, onTargetCount, goalsCount);
    const safeOnTarget = Math.max(onTargetCount, goalsCount);
    for (let i = 0; i < safeTotal; i++) {
      const isGoal = i < goalsCount;
      const onTarget = isGoal || i < safeOnTarget;
      const distFactor = isGoal ? 0.08 + rng() * 0.16 : onTarget ? 0.1 + rng() * 0.22 : 0.12 + rng() * 0.28;
      const nx = team === 'home' ? 1 - distFactor : distFactor;
      const nz = 0.24 + rng() * 0.52;
      const targetYNorm = onTarget
        ? (rng() * 1.65 - 0.825)
        : (rng() < 0.5 ? -1 : 1) * (1.08 + rng() * 0.55);

      const fallbackAttackers = club.squad.filter((p) => p.position === 'ATA' || p.position === 'MEI');
      const perfPick = pool.length > 0 ? pool[i % pool.length] : null;
      const squadPick = fallbackAttackers[i % Math.max(1, fallbackAttackers.length)] ?? club.squad[club.squad.length - 1];

      out.push({
        id: `syn-${team}-${i}`,
        team,
        playerId: perfPick?.playerId,
        playerName: perfPick?.name ?? squadPick?.name ?? (team === 'home' ? club.shortName : club.shortName),
        minute: Math.min(90, Math.max(2, Math.round(4 + rng() * 84))),
        nx,
        nz,
        targetYNorm: Number(targetYNorm.toFixed(2)),
        onTarget,
        isGoal,
        power: Number((0.55 + rng() * 0.42).toFixed(2)),
      });
    }
  };

  buildTeamShots('home', stats.homeShots, stats.homeShotsOnTarget, stats.homeGoals, homeClub, homeShooters);
  buildTeamShots('away', stats.awayShots, stats.awayShotsOnTarget, stats.awayGoals, awayClub, awayShooters);

  return out.sort((a, b) => a.minute - b.minute);
}

function colorStopForHeat(v: number): [number, number, number, number] {
  if (v <= 0.04) return [0, 0, 0, 0];
  const t = Math.min(1, Math.max(0, v));
  if (t < 0.35) {
    const k = t / 0.35;
    return [16, Math.round(145 + k * 55), Math.round(125 - k * 25), Math.round(k * 135)];
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return [Math.round(16 + k * 232), Math.round(200 - k * 15), Math.round(100 - k * 75), Math.round(135 + k * 65)];
  }
  const k = (t - 0.7) / 0.3;
  return [Math.round(248), Math.round(185 - k * 135), Math.round(25 + k * 15), Math.round(200 + k * 42)];
}

const PitchHeatmapCanvas: React.FC<{
  grid: number[];
  cols: number;
  rows: number;
}> = ({ grid, cols, rows }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 320;
    const h = 200;
    canvas.width = w;
    canvas.height = h;

    const maxVal = Math.max(0.001, ...grid);
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let y = 0; y < h; y++) {
      const gy = (y / (h - 1)) * (rows - 1);
      const r0 = Math.floor(gy);
      const r1 = Math.min(rows - 1, r0 + 1);
      const fy = gy - r0;

      for (let x = 0; x < w; x++) {
        const gx = (x / (w - 1)) * (cols - 1);
        const c0 = Math.floor(gx);
        const c1 = Math.min(cols - 1, c0 + 1);
        const fx = gx - c0;

        const v00 = grid[r0 * cols + c0] ?? 0;
        const v10 = grid[r0 * cols + c1] ?? 0;
        const v01 = grid[r1 * cols + c0] ?? 0;
        const v11 = grid[r1 * cols + c1] ?? 0;

        const top = v00 * (1 - fx) + v10 * fx;
        const bot = v01 * (1 - fx) + v11 * fx;
        const val = (top * (1 - fy) + bot * fy) / maxVal;
        const curved = Math.pow(Math.min(1, val * 1.15), 0.78);

        const [r, g, b, a] = colorStopForHeat(curved);
        const pIdx = (y * w + x) * 4;
        data[pIdx] = r;
        data[pIdx + 1] = g;
        data[pIdx + 2] = b;
        data[pIdx + 3] = a;
      }
    }

    ctx.putImageData(img, 0, 0);
  }, [grid, cols, rows]);

  return (
    <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#0e321f] shadow-inner">
      {/* Grass Stripes & Crisp Pitch Markings */}
      <svg
        viewBox="0 0 160 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        {Array.from({ length: 10 }).map((_, i) => (
          <rect
            key={i}
            x={i * 16}
            y={0}
            width={16}
            height={100}
            fill={i % 2 === 0 ? '#113a24' : '#0e321f'}
          />
        ))}
        {/* Outer Boundary */}
        <rect x={4} y={4} width={152} height={92} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={0.7} />
        {/* Halfway Line & Circle */}
        <line x1={80} y1={4} x2={80} y2={96} stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <circle cx={80} cy={50} r={12.5} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <circle cx={80} cy={50} r={0.9} fill="rgba(255,255,255,0.65)" />
        {/* Left Penalty Area (Home defends) */}
        <rect x={4} y={22} width={22} height={56} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <rect x={4} y={36} width={7.5} height={28} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <rect x={1.8} y={43} width={2.2} height={14} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={0.7} />
        {/* Right Penalty Area (Away defends) */}
        <rect x={134} y={22} width={22} height={56} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <rect x={148.5} y={36} width={7.5} height={28} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
        <rect x={156} y={43} width={2.2} height={14} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={0.7} />
      </svg>

      {/* Smooth Interpolated Heatmap Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ filter: 'blur(6px)' }}
      />

      {/* Crisp Overlay Pitch Lines on Top for Depth */}
      <svg
        viewBox="0 0 160 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
      >
        <rect x={4} y={4} width={152} height={92} fill="none" stroke="#ffffff" strokeWidth={0.55} />
        <line x1={80} y1={4} x2={80} y2={96} stroke="#ffffff" strokeWidth={0.55} />
        <circle cx={80} cy={50} r={12.5} fill="none" stroke="#ffffff" strokeWidth={0.55} />
        <rect x={4} y={22} width={22} height={56} fill="none" stroke="#ffffff" strokeWidth={0.55} />
        <rect x={134} y={22} width={22} height={56} fill="none" stroke="#ffffff" strokeWidth={0.55} />
      </svg>
    </div>
  );
};

const ShotAccuracyGauge: React.FC<{
  club: Club;
  shots: number;
  onTarget: number;
  goals: number;
  accentColor: string;
}> = ({ club, shots, onTarget, goals, accentColor }) => {
  const accuracyPct = shots > 0 ? Math.round((onTarget / shots) * 100) : 0;
  const conversionPct = shots > 0 ? Math.round((goals / shots) * 100) : 0;
  const offTarget = Math.max(0, shots - onTarget);
  const savedOnTarget = Math.max(0, onTarget - goals);

  const radius = 32;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (accuracyPct / 100) * circ;

  return (
    <div className="p-3.5 rounded-xl bg-[#08100d] border border-white/10 flex items-center gap-3.5">
      <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
          <circle cx="40" cy="40" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-tabular font-extrabold text-base text-white">{accuracyPct}%</span>
          <span className="text-[9px] uppercase text-slate-400 font-bold">no alvo</span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <ClubCrest club={club} size={20} />
          <span className="font-display font-bold text-sm text-white truncate">{club.shortName}</span>
          <span className="text-[10px] font-mono-tabular text-amber-300 ml-auto">
            Conv. {conversionPct}%
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded bg-amber-500/15 border border-amber-400/25 py-1">
            <div className="font-mono-tabular font-extrabold text-xs text-amber-300">{goals}</div>
            <div className="text-[9px] text-slate-400">Gols</div>
          </div>
          <div className="rounded bg-emerald-500/15 border border-emerald-400/25 py-1">
            <div className="font-mono-tabular font-extrabold text-xs text-emerald-300">{savedOnTarget}</div>
            <div className="text-[9px] text-slate-400">No Alvo</div>
          </div>
          <div className="rounded bg-white/5 border border-white/10 py-1">
            <div className="font-mono-tabular font-extrabold text-xs text-slate-300">{offTarget}</div>
            <div className="text-[9px] text-slate-400">Fora</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PostMatchSummary: React.FC<PostMatchSummaryProps> = ({
  homeClub,
  awayClub,
  homeGoals,
  awayGoals,
  stats,
  playerPerformances,
  competitionName,
  stadiumName,
  broadcastBadge,
  userSide = 'home',
  titleOverride,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  celebrationActionLabel,
  onCelebrationAction,
}) => {
  const [tab, setTab] = useState<SummaryTab>('analytics');
  const [heatmapFilter, setHeatmapFilter] = useState<HeatmapFilter>('both');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('all');
  const [shotTeamFilter, setShotTeamFilter] = useState<'both' | 'home' | 'away'>('both');
  const [selectedShot, setSelectedShot] = useState<MatchShotEvent | null>(null);
  const [playerSideFilter, setPlayerSideFilter] = useState<'all' | 'home' | 'away'>(userSide);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const hasLiveHeatmap = Boolean(
    stats.heatmap &&
      (stats.heatmap.homeGrid.some((v) => v > 0) || stats.heatmap.awayGrid.some((v) => v > 0))
  );

  const resolvedHeatmap = useMemo(() => {
    if (hasLiveHeatmap && stats.heatmap) return stats.heatmap;
    return synthesizeHeatmapFromStats(stats, homeClub, awayClub);
  }, [hasLiveHeatmap, stats, homeClub, awayClub]);

  const hasLiveShots = Boolean(stats.shotsTimeline && stats.shotsTimeline.length > 0);
  const resolvedShots = useMemo(() => {
    if (hasLiveShots && stats.shotsTimeline) return stats.shotsTimeline;
    return synthesizeShotsFromStats(stats, homeClub, awayClub, playerPerformances);
  }, [hasLiveShots, stats, homeClub, awayClub, playerPerformances]);

  const playerOptions = useMemo(() => {
    const grids = resolvedHeatmap.playerGrids;
    if (!grids || !playerPerformances) return [];
    return playerPerformances
      .filter((p) => {
        if (heatmapFilter !== 'both' && p.team !== heatmapFilter) return false;
        const arr = grids[p.playerId];
        return Boolean(arr && arr.some((v) => v > 0));
      })
      .sort((a, b) => b.rating - a.rating);
  }, [resolvedHeatmap.playerGrids, playerPerformances, heatmapFilter]);

  const activeGrid = useMemo(() => {
    const totalCells = resolvedHeatmap.cols * resolvedHeatmap.rows;
    if (selectedPlayerId !== 'all' && resolvedHeatmap.playerGrids?.[selectedPlayerId]) {
      return resolvedHeatmap.playerGrids[selectedPlayerId];
    }
    if (heatmapFilter === 'home') return resolvedHeatmap.homeGrid;
    if (heatmapFilter === 'away') return resolvedHeatmap.awayGrid;

    const combined = new Array(totalCells).fill(0);
    for (let i = 0; i < totalCells; i++) {
      combined[i] = (resolvedHeatmap.homeGrid[i] ?? 0) + (resolvedHeatmap.awayGrid[i] ?? 0);
    }
    return combined;
  }, [resolvedHeatmap, heatmapFilter, selectedPlayerId]);

  const zoneShares = useMemo(() => {
    const { cols, rows } = resolvedHeatmap;
    let left = 0;
    let mid = 0;
    let right = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = activeGrid[r * cols + c] ?? 0;
        const frac = (c + 0.5) / cols;
        if (frac < 0.333) left += val;
        else if (frac < 0.667) mid += val;
        else right += val;
      }
    }
    const total = Math.max(0.001, left + mid + right);
    const lPct = Math.round((left / total) * 100);
    const mPct = Math.round((mid / total) * 100);
    const rPct = Math.max(0, 100 - lPct - mPct);
    // If viewing away team (attacks right -> left), flip Defensive/Offensive perspective label naturally
    if (heatmapFilter === 'away') {
      return { def: rPct, mid: mPct, att: lPct };
    }
    return { def: lPct, mid: mPct, att: rPct };
  }, [activeGrid, resolvedHeatmap, heatmapFilter]);

  const filteredShots = useMemo(() => {
    if (shotTeamFilter === 'both') return resolvedShots;
    return resolvedShots.filter((s) => s.team === shotTeamFilter);
  }, [resolvedShots, shotTeamFilter]);

  const motm = useMemo(() => {
    if (!playerPerformances || playerPerformances.length === 0) return null;
    return playerPerformances.slice().sort((a, b) => b.rating - a.rating || b.goals - a.goals)[0];
  }, [playerPerformances]);

  const homeAccPct = stats.homeShots > 0 ? Math.round((stats.homeShotsOnTarget / stats.homeShots) * 100) : 0;
  const awayAccPct = stats.awayShots > 0 ? Math.round((stats.awayShotsOnTarget / stats.awayShots) * 100) : 0;

  const shootoutWinner = stats.penaltyShootout?.winner;
  const userWonFinal =
    shootoutWinner !== undefined
      ? shootoutWinner === userSide
      : (userSide === 'home' && homeGoals > awayGoals) ||
        (userSide === 'away' && awayGoals > homeGoals);
  const userWon =
    (userSide === 'home' && homeGoals > awayGoals) || (userSide === 'away' && awayGoals > homeGoals);
  const isDraw = homeGoals === awayGoals && !stats.penaltyShootout;
  const resultBanner = shootoutWinner
    ? userWonFinal
      ? { label: 'Vitória nos Pênaltis', cls: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/12' }
      : { label: 'Derrota nos Pênaltis', cls: 'text-rose-300 border-rose-400/35 bg-rose-500/12' }
    : userWon
    ? { label: 'Vitória Conquistada', cls: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/12' }
    : isDraw
    ? { label: 'Empate no Placar', cls: 'text-amber-300 border-amber-400/35 bg-amber-500/12' }
    : { label: 'Derrota em Campo', cls: 'text-rose-300 border-rose-400/35 bg-rose-500/12' };

  const statRows = [
    {
      label: 'Posse de Bola',
      h: `${stats.homePossession}%`,
      a: `${stats.awayPossession}%`,
      pct: stats.homePossession,
    },
    {
      label: 'Finalizações Totais',
      h: stats.homeShots,
      a: stats.awayShots,
      pct:
        stats.homeShots + stats.awayShots === 0
          ? 50
          : (stats.homeShots / (stats.homeShots + stats.awayShots)) * 100,
    },
    {
      label: 'Chutes no Alvo',
      h: stats.homeShotsOnTarget,
      a: stats.awayShotsOnTarget,
      pct:
        stats.homeShotsOnTarget + stats.awayShotsOnTarget === 0
          ? 50
          : (stats.homeShotsOnTarget / (stats.homeShotsOnTarget + stats.awayShotsOnTarget)) * 100,
    },
    {
      label: 'Precisão nos Chutes',
      h: `${homeAccPct}%`,
      a: `${awayAccPct}%`,
      pct: homeAccPct + awayAccPct === 0 ? 50 : (homeAccPct / (homeAccPct + awayAccPct)) * 100,
    },
    {
      label: 'Passes Certos',
      h: stats.homePasses,
      a: stats.awayPasses,
      pct:
        stats.homePasses + stats.awayPasses === 0
          ? 50
          : (stats.homePasses / (stats.homePasses + stats.awayPasses)) * 100,
    },
    {
      label: 'Desarmes',
      h: stats.homeTackles ?? 0,
      a: stats.awayTackles ?? 0,
      pct:
        (stats.homeTackles ?? 0) + (stats.awayTackles ?? 0) === 0
          ? 50
          : ((stats.homeTackles ?? 0) / ((stats.homeTackles ?? 0) + (stats.awayTackles ?? 0))) * 100,
    },
    {
      label: 'Defesas do Goleiro',
      h: stats.homeSaves ?? 0,
      a: stats.awaySaves ?? 0,
      pct:
        (stats.homeSaves ?? 0) + (stats.awaySaves ?? 0) === 0
          ? 50
          : ((stats.homeSaves ?? 0) / ((stats.homeSaves ?? 0) + (stats.awaySaves ?? 0))) * 100,
    },
    {
      label: 'Escanteios',
      h: stats.homeCorners ?? 0,
      a: stats.awayCorners ?? 0,
      pct:
        (stats.homeCorners ?? 0) + (stats.awayCorners ?? 0) === 0
          ? 50
          : ((stats.homeCorners ?? 0) / ((stats.homeCorners ?? 0) + (stats.awayCorners ?? 0))) * 100,
    },
    {
      label: 'Faltas Cometidas',
      h: stats.homeFouls ?? 0,
      a: stats.awayFouls ?? 0,
      pct:
        (stats.homeFouls ?? 0) + (stats.awayFouls ?? 0) === 0
          ? 50
          : ((stats.homeFouls ?? 0) / ((stats.homeFouls ?? 0) + (stats.awayFouls ?? 0))) * 100,
    },
    {
      label: 'Cartões Amarelos',
      h: stats.homeYellowCards ?? 0,
      a: stats.awayYellowCards ?? 0,
      pct:
        (stats.homeYellowCards ?? 0) + (stats.awayYellowCards ?? 0) === 0
          ? 50
          : ((stats.homeYellowCards ?? 0) /
              ((stats.homeYellowCards ?? 0) + (stats.awayYellowCards ?? 0))) *
            100,
    },
  ];

  const homeTotalW = Math.max(1, stats.homeShots);
  const awayTotalW = Math.max(1, stats.awayShots);

  return (
    <div className="w-full max-w-5xl rounded-2xl bg-[#0a1310] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
      {/* Header Banner */}
      <div className="px-5 py-4 bg-[#070d0b] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            {competitionName} · {stadiumName}
            {broadcastBadge ? ` · ${broadcastBadge}` : ''}
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {titleOverride ?? 'Resumo Pós-Jogo & Telemetria'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-md border text-xs font-bold ${resultBanner.cls}`}>
            {resultBanner.label}
          </span>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Scoreboard + Man of the Match */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 flex items-center justify-between bg-[#070d0b] border border-white/10 rounded-xl px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <ClubCrest club={homeClub} size={50} />
              <div className="min-w-0">
                <div className="font-display font-extrabold text-xl text-white truncate">
                  {homeClub.shortName}
                </div>
                <div className="text-xs text-slate-400 truncate">{homeClub.name}</div>
              </div>
            </div>

            <div className="text-center px-3 shrink-0">
              <div className="font-mono-tabular font-extrabold text-4xl sm:text-5xl text-amber-400">
                {homeGoals} <span className="text-slate-600">-</span> {awayGoals}
              </div>
              {stats.penaltyShootout && (
                <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-[11px] font-mono-tabular font-extrabold text-amber-300">
                  Pênaltis: {stats.penaltyShootout.homeScore} x {stats.penaltyShootout.awayScore}
                </div>
              )}
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">
                {stats.extraTimePlayed ? 'Após Prorrogação' : 'Placar Final'}
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                Acréscimos: 1ºT +{stats.addedTimeFirstHalf ?? 2}&apos; · 2ºT +
                {stats.addedTimeSecondHalf ?? 3}&apos;
              </div>
            </div>

            <div className="flex items-center gap-3 text-right min-w-0 justify-end">
              <div className="min-w-0">
                <div className="font-display font-extrabold text-xl text-white truncate">
                  {awayClub.shortName}
                </div>
                <div className="text-xs text-slate-400 truncate">{awayClub.name}</div>
              </div>
              <ClubCrest club={awayClub} size={50} />
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#070d0b] border border-amber-400/25 rounded-xl px-4 py-3.5 flex items-center gap-3">
            {motm ? (
              <>
                <PlayerAvatarPhoto
                  name={motm.name}
                  clubName={motm.team === 'home' ? homeClub.name : awayClub.name}
                  number={motm.number}
                  primaryColor={motm.team === 'home' ? homeClub.colors.primary : awayClub.colors.primary}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                    <Award className="w-3.5 h-3.5" />
                    Craque da Partida
                  </div>
                  <div className="font-display font-bold text-base text-white truncate">
                    #{motm.number} {motm.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {motm.team === 'home' ? homeClub.shortName : awayClub.shortName} · {motm.goals}G ·{' '}
                    {motm.assists}A · {motm.passesCompleted} passes
                  </div>
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-mono-tabular font-extrabold text-base shrink-0">
                  {motm.rating.toFixed(1)}
                </div>
              </>
            ) : (
              <div className="w-full text-xs text-slate-400 flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-bold text-white">Eficiência Ofensiva</div>
                  <div>
                    {homeClub.shortName} {homeAccPct}% vs {awayClub.shortName} {awayAccPct}% no alvo
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Goal Timeline & Special Badges (#389, #390, #398, #507, #508) */}
        {(() => {
          const goalEvents = resolvedShots.filter((s) => s.isGoal);
          const hatTrickHero = playerPerformances?.find((p) => p.goals >= 3);
          const isGoleada = Math.abs(homeGoals - awayGoals) >= 3;
          const isComeback = (stats.maxUserDeficit ?? 0) >= 2 && userWon;
          const superSubHero = playerPerformances?.find((p) => p.subbedInMinute !== undefined && p.goals > 0);
          if (
            goalEvents.length === 0 &&
            !hatTrickHero &&
            !isGoleada &&
            !isComeback &&
            !stats.penaltyShootout
          ) {
            return null;
          }
          return (
            <div className="px-4 py-2.5 rounded-xl bg-[#070d0b] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-300">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Linha do Tempo:
                </span>
                {goalEvents.length === 0 ? (
                  <span className="text-slate-500">Sem gols no tempo regulamentar</span>
                ) : (
                  goalEvents.map((g) => (
                    <span key={g.id} className="font-mono-tabular text-[11px] text-white">
                      <strong className="text-amber-300">{g.minute}&apos;</strong> {g.playerName} (
                      {g.team === 'home' ? homeClub.shortName : awayClub.shortName})
                    </span>
                  ))
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isComeback && (
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-[11px] font-extrabold text-amber-300">
                    Virada Histórica
                  </span>
                )}
                {superSubHero && (
                  <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-[11px] font-extrabold text-violet-300">
                    Super-Sub: {superSubHero.name}
                  </span>
                )}
                {hatTrickHero && (
                  <span className="text-[11px] font-extrabold text-amber-300">
                    Hat-Trick: {hatTrickHero.name} ({hatTrickHero.goals}G)
                  </span>
                )}
                {isGoleada && (
                  <span className="text-[11px] font-extrabold text-emerald-400">
                    Goleada Histórica
                  </span>
                )}
                {stats.penaltyShootout?.decisiveTakerName && (
                  <span className="text-[11px] font-extrabold text-sky-300">
                    Cobrança Decisiva: {stats.penaltyShootout.decisiveTakerName}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'analytics' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            Mapa de Calor &amp; Visão Geral
          </button>
          <button
            type="button"
            onClick={() => setTab('shots')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === 'shots' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Precisão &amp; Mapa de Chutes ({resolvedShots.length})
          </button>
          {playerPerformances && playerPerformances.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('players')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                tab === 'players' ? 'bg-sky-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Notas dos Jogadores ({playerPerformances.length})
            </button>
          )}
        </div>

        {/* TAB 1: Heatmap + Shot Accuracy Gauges + Match Stats */}
        {tab === 'analytics' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Player Movement Heatmap Card */}
            <div className="lg:col-span-7 bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    Mapa de Calor — Movimentação em Campo
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hasLiveHeatmap
                      ? 'Amostragem real das posições dos atletas em campo'
                      : 'Distribuição territorial estimada pelas estatísticas da partida'}
                  </div>
                </div>

                {/* Team Filter */}
                <div className="flex items-center gap-1 bg-[#0c1612] border border-white/10 rounded-lg p-1">
                  {(
                    [
                      ['both', 'Ambos'],
                      ['home', homeClub.shortName],
                      ['away', awayClub.shortName],
                    ] as [HeatmapFilter, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setHeatmapFilter(id);
                        setSelectedPlayerId('all');
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                        heatmapFilter === id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Player-specific heatmap selector when live per-player data exists */}
              {playerOptions.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-semibold text-slate-400 shrink-0">
                    Filtrar Atleta:
                  </label>
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0c1612] border border-white/15 text-xs text-white"
                  >
                    <option value="all">
                      Todos os jogadores ({heatmapFilter === 'both' ? 'Mandante + Visitante' : heatmapFilter === 'home' ? homeClub.shortName : awayClub.shortName})
                    </option>
                    {playerOptions.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        #{p.number} {p.name} ({p.position}) · {p.team === 'home' ? homeClub.shortName : awayClub.shortName} · Nota {p.rating.toFixed(1)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Pitch Heatmap Visualization */}
              <PitchHeatmapCanvas
                grid={activeGrid}
                cols={resolvedHeatmap.cols}
                rows={resolvedHeatmap.rows}
              />

              {/* Attack direction + Color Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>
                  {heatmapFilter === 'away'
                    ? `← Ataque ${awayClub.shortName}`
                    : heatmapFilter === 'home'
                    ? `Ataque ${homeClub.shortName} →`
                    : `${homeClub.shortName} ataca →  |  ← ${awayClub.shortName} ataca`}
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Baixa</span>
                  <span
                    className="inline-block w-24 h-2 rounded-sm"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(16,185,129,0.45), rgba(245,158,11,0.85), rgba(239,68,68,0.95))',
                    }}
                  />
                  <span>Alta Intensidade</span>
                </div>
              </div>

              {/* Zone Dominance Bars */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { label: 'Terço Defensivo', val: zoneShares.def, cls: 'bg-sky-400' },
                  { label: 'Meio-Campo', val: zoneShares.mid, cls: 'bg-emerald-400' },
                  { label: 'Terço Ofensivo', val: zoneShares.att, cls: 'bg-amber-400' },
                ].map((z) => (
                  <div key={z.label} className="p-2.5 rounded-lg bg-[#0b1511] border border-white/8">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-slate-400">{z.label}</span>
                      <span className="font-mono-tabular font-bold text-white">{z.val}%</span>
                    </div>
                    <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                      <div className={`h-full ${z.cls}`} style={{ width: `${z.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Shot Accuracy Summary + Match Stats */}
            <div className="lg:col-span-5 space-y-4">
              {/* Shot Accuracy Card */}
              <div className="bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <Target className="w-4 h-4 text-amber-400" />
                    Precisão de Finalizações
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('shots')}
                    className="text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Ver Mapa de Chutes →
                  </button>
                </div>

                <ShotAccuracyGauge
                  club={homeClub}
                  shots={stats.homeShots}
                  onTarget={stats.homeShotsOnTarget}
                  goals={homeGoals}
                  accentColor="#10b981"
                />
                <ShotAccuracyGauge
                  club={awayClub}
                  shots={stats.awayShots}
                  onTarget={stats.awayShotsOnTarget}
                  goals={awayGoals}
                  accentColor="#fbbf24"
                />
              </div>

              {/* Match Comparison Stats Card */}
              <div className="bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-bold text-white mb-1">
                  <BarChart3 className="w-4 h-4 text-sky-400" />
                  Comparativo Estatístico
                </div>

                {statRows.map((row) => (
                  <div key={row.label} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-bold text-emerald-300 w-12 text-left">
                        {row.h}
                      </span>
                      <span className="text-slate-400 text-[11px]">{row.label}</span>
                      <span className="font-mono-tabular font-bold text-amber-300 w-12 text-right">
                        {row.a}
                      </span>
                    </div>
                    <div className="h-1.5 rounded bg-amber-400/25 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Detailed Shot Accuracy Charts & Interactive Pitch Shot Map */}
        {tab === 'shots' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Pitch Shot Map */}
            <div className="lg:col-span-7 bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <Crosshair className="w-4 h-4 text-amber-400" />
                    Mapa de Finalizações em Campo
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Clique em qualquer ponto para ver quem finalizou e o minuto
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-[#0c1612] border border-white/10 rounded-lg p-1">
                  {(
                    [
                      ['both', 'Todos'],
                      ['home', homeClub.shortName],
                      ['away', awayClub.shortName],
                    ] as ['both' | 'home' | 'away', string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setShotTeamFilter(id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        shotTeamFilter === id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden border border-white/15 bg-[#0e321f]">
                <svg viewBox="0 0 160 100" className="w-full h-full">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <rect
                      key={i}
                      x={i * 16}
                      y={0}
                      width={16}
                      height={100}
                      fill={i % 2 === 0 ? '#123d26' : '#0e321f'}
                    />
                  ))}
                  <rect x={4} y={4} width={152} height={92} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={0.7} />
                  <line x1={80} y1={4} x2={80} y2={96} stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <circle cx={80} cy={50} r={12.5} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <rect x={4} y={22} width={22} height={56} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <rect x={4} y={36} width={7.5} height={28} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <rect x={1.8} y={43} width={2.2} height={14} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth={0.7} />
                  <rect x={134} y={22} width={22} height={56} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <rect x={148.5} y={36} width={7.5} height={28} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth={0.65} />
                  <rect x={156} y={43} width={2.2} height={14} fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth={0.7} />

                  {/* Shot trajectories + Markers */}
                  {filteredShots.map((s) => {
                    const sx = 4 + s.nx * 152;
                    const sy = 4 + s.nz * 92;
                    const targetX = s.team === 'home' ? 156 : 4;
                    const targetY = 50 + Math.max(-1.6, Math.min(1.6, s.targetYNorm ?? 0)) * 7;
                    const strokeColor = s.isGoal
                      ? '#fbbf24'
                      : s.onTarget
                      ? s.team === 'home'
                        ? '#34d399'
                        : '#38bdf8'
                      : '#94a3b8';

                    return (
                      <g
                        key={s.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedShot(s)}
                      >
                        <line
                          x1={sx}
                          y1={sy}
                          x2={targetX}
                          y2={targetY}
                          stroke={strokeColor}
                          strokeWidth={s.isGoal ? 0.85 : 0.45}
                          strokeDasharray={s.isGoal ? undefined : '1.6 1.4'}
                          opacity={selectedShot?.id === s.id ? 0.95 : s.isGoal ? 0.72 : 0.35}
                        />
                        <circle
                          cx={sx}
                          cy={sy}
                          r={s.isGoal ? 3.2 : selectedShot?.id === s.id ? 2.8 : 2.1}
                          fill={
                            s.isGoal
                              ? '#fbbf24'
                              : s.onTarget
                              ? s.team === 'home'
                                ? '#10b981'
                                : '#38bdf8'
                              : '#1e293b'
                          }
                          stroke={s.isGoal ? '#ffffff' : strokeColor}
                          strokeWidth={s.isGoal ? 0.85 : 0.7}
                        />
                        {!s.onTarget && (
                          <text
                            x={sx}
                            y={sy + 0.9}
                            textAnchor="middle"
                            fontSize="2.8"
                            fontWeight="bold"
                            fill="#f87171"
                          >
                            ×
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Legend & Selected Shot Inspector */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-white inline-block" />
                    Gol
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                    No Alvo ({homeClub.shortName})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                    No Alvo ({awayClub.shortName})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-rose-400 font-bold">×</span>
                    Para Fora
                  </span>
                </div>
              </div>

              {selectedShot && (
                <div className="p-2.5 rounded-lg bg-[#0d1814] border border-amber-400/35 text-xs flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tabular font-bold text-amber-300 mr-2">
                      {selectedShot.minute}&apos;
                    </span>
                    <span className="font-bold text-white">{selectedShot.playerName}</span>{' '}
                    <span className="text-slate-400">
                      ({selectedShot.team === 'home' ? homeClub.shortName : awayClub.shortName})
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      selectedShot.isGoal
                        ? 'bg-amber-400 text-slate-950'
                        : selectedShot.onTarget
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {selectedShot.isGoal ? 'Gol!' : selectedShot.onTarget ? 'No Alvo / Defendido' : 'Para Fora'}
                  </span>
                </div>
              )}
            </div>

            {/* Right Column: Stacked Outcome Chart + Goalmouth Placement */}
            <div className="lg:col-span-5 space-y-4">
              {/* Stacked Shot Outcome Comparison Chart */}
              <div className="bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-4">
                <div className="text-sm font-bold text-white">Distribuição de Desempenho nos Chutes</div>

                {[
                  {
                    club: homeClub,
                    shots: stats.homeShots,
                    onTarget: stats.homeShotsOnTarget,
                    goals: homeGoals,
                    totalDenom: homeTotalW,
                    acc: homeAccPct,
                  },
                  {
                    club: awayClub,
                    shots: stats.awayShots,
                    onTarget: stats.awayShotsOnTarget,
                    goals: awayGoals,
                    totalDenom: awayTotalW,
                    acc: awayAccPct,
                  },
                ].map((item) => {
                  const savedCount = Math.max(0, item.onTarget - item.goals);
                  const offCount = Math.max(0, item.shots - item.onTarget);
                  const gPct = (item.goals / item.totalDenom) * 100;
                  const sPct = (savedCount / item.totalDenom) * 100;
                  const oPct = (offCount / item.totalDenom) * 100;
                  return (
                    <div key={item.club.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <ClubCrest club={item.club} size={18} />
                          <span className="font-bold text-white">{item.club.shortName}</span>
                        </div>
                        <span className="font-mono-tabular text-slate-300">
                          {item.shots} chutes · <strong className="text-emerald-300">{item.acc}% precisão</strong>
                        </span>
                      </div>

                      <div className="h-5 rounded-md overflow-hidden bg-white/5 border border-white/10 flex">
                        {item.shots === 0 ? (
                          <div className="w-full flex items-center justify-center text-[10px] text-slate-500">
                            Sem finalizações
                          </div>
                        ) : (
                          <>
                            {gPct > 0 && (
                              <div
                                className="h-full bg-amber-400 flex items-center justify-center text-[10px] font-bold text-slate-950"
                                style={{ width: `${gPct}%` }}
                                title={`Gols: ${item.goals}`}
                              >
                                {gPct >= 14 ? item.goals : ''}
                              </div>
                            )}
                            {sPct > 0 && (
                              <div
                                className="h-full bg-emerald-500 flex items-center justify-center text-[10px] font-bold text-slate-950"
                                style={{ width: `${sPct}%` }}
                                title={`No Alvo (Defendidos): ${savedCount}`}
                              >
                                {sPct >= 14 ? savedCount : ''}
                              </div>
                            )}
                            {oPct > 0 && (
                              <div
                                className="h-full bg-slate-600 flex items-center justify-center text-[10px] font-bold text-white"
                                style={{ width: `${oPct}%` }}
                                title={`Para Fora: ${offCount}`}
                              >
                                {oPct >= 14 ? offCount : ''}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="flex flex-wrap gap-3 text-[10px] text-slate-400 pt-1">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> Gols
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> No Alvo (Defendidos)
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-600 inline-block" /> Para Fora
                  </span>
                </div>
              </div>

              {/* Goalmouth Placement Diagram */}
              <div className="bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="text-sm font-bold text-white">Direção na Meta (Raio-X do Gol)</div>
                <p className="text-[11px] text-slate-400">
                  Posição horizontal das finalizações em relação às traves
                </p>

                <div className="w-full rounded-lg bg-[#0b1511] border border-white/10 p-2">
                  <svg viewBox="0 0 220 82" className="w-full h-24">
                    {/* Pitch ground line */}
                    <line x1={8} y1={72} x2={212} y2={72} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />
                    {/* Goal Frame */}
                    <rect
                      x={50}
                      y={16}
                      width={120}
                      height={56}
                      fill="rgba(16,185,129,0.06)"
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth={2.5}
                    />
                    {/* Net subtle grid */}
                    <line x1={110} y1={16} x2={110} y2={72} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                    {/* Shot Dots inside/around frame */}
                    {filteredShots.map((s, idx) => {
                      const norm = Math.max(-1.6, Math.min(1.6, s.targetYNorm ?? 0));
                      const cx = 110 + norm * 56;
                      // Deterministic vertical height by power / index
                      const cy = s.isGoal
                        ? 26 + ((idx * 13) % 38)
                        : s.onTarget
                        ? 24 + ((idx * 17) % 40)
                        : 18 + ((idx * 19) % 46);
                      return (
                        <circle
                          key={s.id}
                          cx={cx}
                          cy={cy}
                          r={s.isGoal ? 4.5 : 3.2}
                          fill={s.isGoal ? '#fbbf24' : s.onTarget ? '#10b981' : '#f43f5e'}
                          stroke={s.isGoal ? '#ffffff' : 'rgba(0,0,0,0.4)'}
                          strokeWidth={1}
                          opacity={0.92}
                        />
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Player Ratings & Individual Performance */}
        {tab === 'players' && playerPerformances && (
          <div className="bg-[#070d0b] border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-white">Atuação Individual dos Jogadores</div>
              <div className="flex items-center gap-1 bg-[#0c1612] border border-white/10 rounded-lg p-1">
                {(
                  [
                    ['all', 'Todos'],
                    ['home', homeClub.shortName],
                    ['away', awayClub.shortName],
                  ] as ['all' | 'home' | 'away', string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPlayerSideFilter(id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      playerSideFilter === id
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto border border-white/10 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#0b1511] text-slate-400 sticky top-0">
                  <tr>
                    <th className="py-2 px-3 text-left">Jogador</th>
                    <th className="py-2 px-2 text-center">Clube</th>
                    <th className="py-2 px-2 text-right">G</th>
                    <th className="py-2 px-2 text-right">A</th>
                    <th className="py-2 px-2 text-right">CHU</th>
                    <th className="py-2 px-2 text-right">PAS</th>
                    <th className="py-2 px-2 text-right">DES</th>
                    <th className="py-2 px-2 text-right">DEF</th>
                    <th className="py-2 px-3 text-right">Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {playerPerformances
                    .filter((p) => playerSideFilter === 'all' || p.team === playerSideFilter)
                    .slice()
                    .sort((a, b) => b.rating - a.rating)
                    .map((p) => {
                      const club = p.team === 'home' ? homeClub : awayClub;
                      return (
                        <tr key={p.playerId} className="border-t border-white/5 text-slate-200">
                          <td className="py-2 px-3 font-semibold">
                            <div className="flex items-center gap-2">
                              <PlayerAvatarPhoto
                                name={p.name}
                                clubName={club.name}
                                number={p.number}
                                primaryColor={club.colors.primary}
                                size="sm"
                              />
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>
                                    #{p.number} {p.name}{' '}
                                    <span className="text-slate-400 font-normal">({p.position})</span>
                                  </span>
                                  {p.subbedInMinute !== undefined && p.goals > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-[9px] font-extrabold text-violet-300 uppercase">
                                      Super-Sub
                                    </span>
                                  )}
                                  {p.injuredInMatch && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-[9px] font-extrabold text-rose-300 uppercase">
                                      DM
                                    </span>
                                  )}
                                  {p.yellowCards > 0 && <span className="text-amber-400">🟨</span>}
                                  {p.redCards > 0 && <span className="text-rose-500">🟥</span>}
                                </div>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-center text-[11px] font-bold text-slate-300">
                            {club.shortName}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.goals}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.assists}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.shots}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.passesCompleted}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.tackles}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{p.saves}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular font-extrabold text-amber-400">
                            {p.rating.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-3.5 bg-[#070d0b] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            const goalLines = resolvedShots
              .filter((s) => s.isGoal)
              .map((g) => `${g.minute}' ${g.playerName} (${g.team === 'home' ? homeClub.shortName : awayClub.shortName})`)
              .join(', ');
            const text = [
              `MUNDIAL 26 · SÚMULA OFICIAL (${competitionName})`,
              `${homeClub.name} ${homeGoals} x ${awayGoals} ${awayClub.name} · ${stadiumName}`,
              stats.extraTimePlayed ? 'Prorrogação disputada (120 min)' : '',
              stats.penaltyShootout
                ? `Pênaltis: ${homeClub.shortName} ${stats.penaltyShootout.homeScore} x ${stats.penaltyShootout.awayScore} ${awayClub.shortName}`
                : '',
              `Posse: ${stats.homePossession}% x ${stats.awayPossession}% | Chutes: ${stats.homeShots} (${stats.homeShotsOnTarget} alvo) x ${stats.awayShots} (${stats.awayShotsOnTarget} alvo)`,
              goalLines ? `Gols: ${goalLines}` : 'Sem gols',
              motm ? `Craque do Jogo: ${motm.name} (Nota ${motm.rating.toFixed(1)})` : '',
            ]
              .filter(Boolean)
              .join('\n');
            navigator.clipboard?.writeText(text).catch(() => {});
            setCopiedSummary(true);
            setTimeout(() => setCopiedSummary(false), 2500);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
        >
          {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedSummary ? 'Súmula Copiada!' : 'Copiar Súmula'}
        </button>

        <div className="flex flex-wrap items-center gap-3 ml-auto">
          {celebrationActionLabel && onCelebrationAction && (
            <button
              type="button"
              onClick={onCelebrationAction}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              {celebrationActionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {secondaryActionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onPrimaryAction}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4" />
            {primaryActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

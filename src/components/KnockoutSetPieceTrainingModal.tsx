import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Flame,
  Play,
  RotateCcw,
  Shield,
  Target,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { audioSynth } from '../engine/audioSynth';
import { Club, SquadPlayer } from '../types/football';
import { ClubCrest } from './ClubCrest';

export type SetPieceMode = 'penalti' | 'falta';
type FreeKickDistance = 18 | 22 | 26;
type ShotOutcome = 'goal' | 'golaco' | 'save' | 'post' | 'wall' | 'miss';

interface ShotAttempt {
  mode: SetPieceMode;
  outcome: ShotOutcome;
  label: string;
  targetX: number; // -1..1 inside goal width (outside > 1)
  targetY: number; // 0..1 inside goal height (over > 1)
}

interface StoredTrainingStats {
  penaltyGoals: number;
  penaltyShots: number;
  bestPenaltyStreak: number;
  freeKickGoals: number;
  freeKickShots: number;
  bestFreeKickStreak: number;
  skipAutoPrompt?: boolean;
}

const STORAGE_KEY = 'fsm_br_setpiece_training_v1';

const DEFAULT_STATS: StoredTrainingStats = {
  penaltyGoals: 0,
  penaltyShots: 0,
  bestPenaltyStreak: 0,
  freeKickGoals: 0,
  freeKickShots: 0,
  bestFreeKickStreak: 0,
  skipAutoPrompt: false,
};

export function loadSetPieceTrainingStats(): StoredTrainingStats {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_STATS };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<StoredTrainingStats>;
    return {
      penaltyGoals: Number(parsed.penaltyGoals) || 0,
      penaltyShots: Number(parsed.penaltyShots) || 0,
      bestPenaltyStreak: Number(parsed.bestPenaltyStreak) || 0,
      freeKickGoals: Number(parsed.freeKickGoals) || 0,
      freeKickShots: Number(parsed.freeKickShots) || 0,
      bestFreeKickStreak: Number(parsed.bestFreeKickStreak) || 0,
      skipAutoPrompt: Boolean(parsed.skipAutoPrompt),
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function shouldAutoPromptKnockoutTraining(): boolean {
  return !loadSetPieceTrainingStats().skipAutoPrompt;
}

function saveSetPieceTrainingStats(next: StoredTrainingStats) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
}

// SVG scene coordinates (viewBox 0 0 640 340)
const GOAL_LEFT = 150;
const GOAL_RIGHT = 490;
const GOAL_TOP = 64;
const GOAL_BOTTOM = 198;
const GOAL_W = GOAL_RIGHT - GOAL_LEFT;
const GOAL_H = GOAL_BOTTOM - GOAL_TOP;
const GOAL_CENTER_X = (GOAL_LEFT + GOAL_RIGHT) / 2;

function getBallStart(mode: SetPieceMode, distance: FreeKickDistance): { x: number; y: number } {
  if (mode === 'penalti') return { x: 320, y: 294 };
  if (distance === 18) return { x: 320, y: 302 };
  if (distance === 22) return { x: 268, y: 308 };
  return { x: 392, y: 312 };
}

function getWallXRange(distance: FreeKickDistance): { centerX: number; halfWidth: number; topY: number; bottomY: number } {
  if (distance === 18) return { centerX: 332, halfWidth: 50, topY: 168, bottomY: 256 };
  if (distance === 22) return { centerX: 292, halfWidth: 52, topY: 166, bottomY: 258 };
  return { centerX: 356, halfWidth: 52, topY: 166, bottomY: 258 };
}

function getKickerRating(player: SquadPlayer | undefined): number {
  if (!player) return 78;
  return Math.round(player.shooting * 0.6 + player.rating * 0.4);
}

export interface KnockoutSetPieceTrainingModalProps {
  open: boolean;
  userClub: Club;
  opponentClub: Club;
  competitionName: string;
  roundLabel?: string;
  initialMode?: SetPieceMode;
  launchMatchLabel?: string;
  onLaunchMatch?: () => void;
  onClose: () => void;
  showAutoPromptToggle?: boolean;
}

export const KnockoutSetPieceTrainingModal: React.FC<KnockoutSetPieceTrainingModalProps> = ({
  open,
  userClub,
  opponentClub,
  competitionName,
  roundLabel = 'Mata-Mata Eliminatório',
  initialMode = 'penalti',
  launchMatchLabel = 'Ir para a Partida em 3D',
  onLaunchMatch,
  onClose,
  showAutoPromptToggle = false,
}) => {
  const [mode, setMode] = useState<SetPieceMode>(initialMode);
  const [distance, setDistance] = useState<FreeKickDistance>(22);
  const [power, setPower] = useState(74);
  const [curve, setCurve] = useState(0); // -100 (esquerda) .. +100 (direita)
  const [aim, setAim] = useState<{ x: number; y: number }>({ x: 0.58, y: 0.72 });
  const [stats, setStats] = useState<StoredTrainingStats>(() => loadSetPieceTrainingStats());

  // Round & live animation state
  const [roundAttempts, setRoundAttempts] = useState<ShotAttempt[]>([]);
  const [streak, setStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [isShooting, setIsShooting] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<{
    outcome: ShotOutcome;
    label: string;
    detail: string;
  } | null>(null);

  const [ballPos, setBallPos] = useState<{ x: number; y: number; scale: number }>({
    x: 320,
    y: 294,
    scale: 1,
  });
  const [gkPose, setGkPose] = useState<{ x: number; y: number; tilt: number }>({
    x: GOAL_CENTER_X,
    y: GOAL_BOTTOM - 2,
    tilt: 0,
  });
  const [wallJump, setWallJump] = useState(0);
  const [netRipple, setNetRipple] = useState<{ x: number; y: number; strength: number } | null>(null);
  const [shotTrail, setShotTrail] = useState<Array<{ x: number; y: number }>>([]);

  const rafRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const topTakers = useMemo(() => {
    const outfield = userClub.squad.filter((p) => p.position !== 'GOL');
    return [...outfield]
      .sort((a, b) => getKickerRating(b) - getKickerRating(a))
      .slice(0, 6);
  }, [userClub.squad]);

  const [selectedTakerNum, setSelectedTakerNum] = useState<number>(
    () => topTakers[0]?.number ?? 10
  );

  const activeTaker = useMemo(
    () => topTakers.find((p) => p.number === selectedTakerNum) ?? topTakers[0],
    [topTakers, selectedTakerNum]
  );

  const opponentGk = useMemo(
    () => opponentClub.squad.find((p) => p.position === 'GOL') ?? opponentClub.squad[0],
    [opponentClub.squad]
  );

  const resetBallAndActors = useCallback(
    (nextMode: SetPieceMode = mode, nextDist: FreeKickDistance = distance) => {
      const start = getBallStart(nextMode, nextDist);
      setBallPos({ x: start.x, y: start.y, scale: 1 });
      setGkPose({ x: GOAL_CENTER_X, y: GOAL_BOTTOM - 2, tilt: 0 });
      setWallJump(0);
      setNetRipple(null);
      setShotTrail([]);
    },
    [mode, distance]
  );

  useEffect(() => {
    if (!open) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }
    setMode(initialMode);
    setRoundAttempts([]);
    setStreak(0);
    setLastOutcome(null);
    setIsShooting(false);
    setStats(loadSetPieceTrainingStats());
    setSelectedTakerNum(topTakers[0]?.number ?? 10);
    resetBallAndActors(initialMode, distance);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, userClub.id]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleModeChange = (nextMode: SetPieceMode) => {
    if (isShooting) return;
    setMode(nextMode);
    setRoundAttempts([]);
    setLastOutcome(null);
    setStreak(0);
    setCurve(nextMode === 'penalti' ? 0 : 28);
    setPower(nextMode === 'penalti' ? 74 : 78);
    setAim(nextMode === 'penalti' ? { x: 0.62, y: 0.72 } : { x: 0.66, y: 0.82 });
    resetBallAndActors(nextMode, distance);
  };

  const handleDistanceChange = (nextDist: FreeKickDistance) => {
    if (isShooting) return;
    setDistance(nextDist);
    resetBallAndActors(mode, nextDist);
  };

  const handleGoalPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isShooting || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 640;
    const sy = ((e.clientY - rect.top) / rect.height) * 340;
    if (sy > GOAL_BOTTOM + 22) return;
    const normX = Math.max(-1.08, Math.min(1.08, (sx - GOAL_CENTER_X) / (GOAL_W / 2)));
    const normY = Math.max(0.05, Math.min(1.12, (GOAL_BOTTOM - sy) / GOAL_H));
    setAim({ x: normX, y: normY });
  };

  const executeShot = useCallback(() => {
    if (isShooting) return;
    setIsShooting(true);
    setLastOutcome(null);
    setNetRipple(null);
    setShotTrail([]);

    const start = getBallStart(mode, distance);
    const kickerRating = getKickerRating(activeTaker);
    const gkRating = opponentGk
      ? Math.round((opponentGk.defending ?? opponentGk.rating) * 0.5 + opponentGk.rating * 0.5)
      : 78;

    // Slight natural dispersion based on power & kicker rating
    const powerRisk = Math.max(0, (power - 76) / 24);
    const skillFactor = Math.max(0.4, Math.min(1.15, (108 - kickerRating) / 36));
    const scatter = (mode === 'penalti' ? 0.095 : 0.14) * (0.45 + powerRisk * 1.15) * skillFactor;

    const jitterX = (Math.random() - 0.5) * 2 * scatter;
    const jitterY = (Math.random() - 0.5) * 1.6 * scatter + Math.max(0, (power - 86) / 100);

    // Curve shifts final horizontal target
    const curveShift = mode === 'penalti' ? (curve / 100) * 0.14 : (curve / 100) * 0.42;
    const rawTargetX = aim.x + curveShift * 0.45 + jitterX;
    const rawTargetY = Math.max(0.04, aim.y + jitterY - (mode === 'falta' && power > 70 ? 0.08 : 0));

    const goalSvgX = GOAL_CENTER_X + rawTargetX * (GOAL_W / 2);
    const goalSvgY = GOAL_BOTTOM - rawTargetY * GOAL_H;

    // Mid-air control point for curved bezier trajectory
    const midBendX =
      (start.x + goalSvgX) / 2 - (curve / 100) * (mode === 'penalti' ? 28 : 96);
    const midLiftY =
      Math.min(start.y, goalSvgY) - (mode === 'penalti' ? 24 + power * 0.22 : 52 + power * 0.42);

    // Wall check for free kicks
    const wall = getWallXRange(distance);
    const tWall = 0.46;
    const wallBallX =
      (1 - tWall) * (1 - tWall) * start.x +
      2 * (1 - tWall) * tWall * midBendX +
      tWall * tWall * goalSvgX;
    const wallBallY =
      (1 - tWall) * (1 - tWall) * start.y +
      2 * (1 - tWall) * tWall * midLiftY +
      tWall * tWall * goalSvgY;

    const hitWall =
      mode === 'falta' &&
      Math.abs(wallBallX - wall.centerX) <= wall.halfWidth &&
      wallBallY >= wall.topY - 6 &&
      wallBallY <= wall.bottomY;

    // Post / crossbar / miss check
    const absX = Math.abs(rawTargetX);
    const isOver = rawTargetY > 1.03;
    const isWide = absX > 1.03;
    const isPostHit =
      !hitWall &&
      !isOver &&
      !isWide &&
      ((absX >= 0.94 && absX <= 1.03 && rawTargetY <= 1.03) ||
        (rawTargetY >= 0.95 && rawTargetY <= 1.03 && absX <= 1.03));

    // Goalkeeper dive prediction
    const gkSmartChance = mode === 'penalti'
      ? Math.min(0.68, 0.34 + (gkRating - 72) * 0.012)
      : Math.min(0.76, 0.48 + (gkRating - 72) * 0.014);
    const guessedCorrectSide = Math.random() < gkSmartChance;
    const targetSide = rawTargetX >= 0.08 ? 1 : rawTargetX <= -0.08 ? -1 : 0;
    const diveSide = guessedCorrectSide
      ? targetSide
      : Math.random() < 0.5
      ? -targetSide || -1
      : 0;
    const diveReach =
      (mode === 'penalti' ? 0.62 : 0.72) + (gkRating - 75) * 0.006 - (power / 100) * 0.14;
    const gkEndX = GOAL_CENTER_X + diveSide * (GOAL_W * 0.38 * Math.max(0.55, diveReach));
    const gkEndY =
      GOAL_BOTTOM - (rawTargetY > 0.62 && guessedCorrectSide ? 54 : rawTargetY > 0.35 ? 28 : 10);

    const gkDistToBall = Math.hypot(
      (goalSvgX - gkEndX) / (GOAL_W / 2),
      (goalSvgY - gkEndY) / GOAL_H
    );
    const cornerBonus = absX > 0.72 && rawTargetY > 0.66;
    const saved =
      !hitWall &&
      !isOver &&
      !isWide &&
      !isPostHit &&
      gkDistToBall < (cornerBonus ? 0.22 : 0.36) + (gkRating - kickerRating) * 0.004;

    let outcome: ShotOutcome = 'goal';
    let label = 'GOL!';
    let detail = `${activeTaker?.name ?? 'Cobrador'} deslocou o goleiro e mandou para a rede!`;
    if (hitWall) {
      outcome = 'wall';
      label = 'NA BARREIRA!';
      detail = 'Faltou curva ou altura para superar a barreira adversária.';
    } else if (isPostHit) {
      outcome = 'post';
      label = 'NA TRAVE!';
      detail = 'Capricho demais! A bola explodiu no travessão/trave.';
    } else if (isOver || isWide) {
      outcome = 'miss';
      label = 'PRA FORA!';
      detail = isOver ? 'Chute forte demais — subiu acima do travessão.' : 'Passou tirando tinta da trave.';
    } else if (saved) {
      outcome = 'save';
      label = `DEFENDEU ${opponentGk?.name?.split(' ')[0]?.toUpperCase() ?? 'O GOLEIRO'}!`;
      detail = 'Boa leitura do goleiro — busque mais o canto alto ou varie a curva.';
    } else if (cornerBonus) {
      outcome = 'golaco';
      label = 'GOLAÇO NO ÂNGULO!';
      detail = mode === 'falta' ? 'Curva de manual! Indefensável no ângulo!' : 'Cobrança perfeita na gaveta!';
    }

    audioSynth.playWhistle('short');
    audioSynth.playKick(Math.max(0.4, power / 100));

    const endX = hitWall ? wallBallX : goalSvgX;
    const endY = hitWall ? wallBallY : goalSvgY;
    const endT = hitWall ? tWall : 1;
    const durationMs = mode === 'penalti' ? 620 - power * 1.4 : 760 - power * 1.6;
    const startAt = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startAt) / durationMs);
      const t = progress * endT;
      const eased = 1 - Math.pow(1 - progress, 2.2);

      const bx = (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * midBendX + t * t * goalSvgX;
      const by = (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * midLiftY + t * t * goalSvgY;
      const bScale = Math.max(0.42, 1 - t * 0.56);

      setBallPos({ x: bx, y: by, scale: bScale });
      setShotTrail((prev) => (prev.length > 18 ? [...prev.slice(-18), { x: bx, y: by }] : [...prev, { x: bx, y: by }]));

      if (mode === 'falta') {
        setWallJump(Math.sin(Math.min(1, progress * 1.65) * Math.PI) * 18);
      }

      setGkPose({
        x: GOAL_CENTER_X + (gkEndX - GOAL_CENTER_X) * eased,
        y: GOAL_BOTTOM - 2 + (gkEndY - (GOAL_BOTTOM - 2)) * eased,
        tilt: diveSide * eased * 58,
      });

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      // Trigger outcome FX & audio
      if (outcome === 'goal' || outcome === 'golaco') {
        audioSynth.playGoalRoar();
        setNetRipple({ x: endX, y: endY, strength: outcome === 'golaco' ? 1 : 0.72 });
      } else if (outcome === 'post') {
        audioSynth.playPostClang();
      } else {
        audioSynth.playSaveRoar();
      }

      const scored = outcome === 'goal' || outcome === 'golaco';
      setLastOutcome({ outcome, label, detail });
      setRoundAttempts((prev) => {
        const next = [...prev, { mode, outcome, label, targetX: rawTargetX, targetY: rawTargetY }];
        return next.length > 5 ? next.slice(-5) : next;
      });
      setStreak((prev) => {
        const nextStreak = scored ? prev + 1 : 0;
        setStats((old) => {
          const updated: StoredTrainingStats = {
            ...old,
            penaltyGoals: old.penaltyGoals + (mode === 'penalti' && scored ? 1 : 0),
            penaltyShots: old.penaltyShots + (mode === 'penalti' ? 1 : 0),
            bestPenaltyStreak:
              mode === 'penalti' ? Math.max(old.bestPenaltyStreak, nextStreak) : old.bestPenaltyStreak,
            freeKickGoals: old.freeKickGoals + (mode === 'falta' && scored ? 1 : 0),
            freeKickShots: old.freeKickShots + (mode === 'falta' ? 1 : 0),
            bestFreeKickStreak:
              mode === 'falta' ? Math.max(old.bestFreeKickStreak, nextStreak) : old.bestFreeKickStreak,
          };
          saveSetPieceTrainingStats(updated);
          return updated;
        });
        return nextStreak;
      });
      if (scored) {
        setPoints((p) => p + (outcome === 'golaco' ? 250 : mode === 'falta' ? 180 : 120));
      }
      setIsShooting(false);
      rafRef.current = null;
    };

    rafRef.current = requestAnimationFrame(step);
  }, [activeTaker, aim, curve, distance, isShooting, mode, opponentGk, power]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isShooting && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        executeShot();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, executeShot, isShooting, onClose]);

  if (!open) return null;

  const roundGoals = roundAttempts.filter((a) => a.outcome === 'goal' || a.outcome === 'golaco').length;
  const roundComplete = roundAttempts.length === 5;
  const wall = getWallXRange(distance);
  const aimSvgX = GOAL_CENTER_X + aim.x * (GOAL_W / 2);
  const aimSvgY = GOAL_BOTTOM - aim.y * GOAL_H;
  const activeAccuracy =
    mode === 'penalti'
      ? stats.penaltyShots > 0
        ? Math.round((stats.penaltyGoals / stats.penaltyShots) * 100)
        : 0
      : stats.freeKickShots > 0
      ? Math.round((stats.freeKickGoals / stats.freeKickShots) * 100)
      : 0;
  const bestStreak = mode === 'penalti' ? stats.bestPenaltyStreak : stats.bestFreeKickStreak;

  const handleToggleSkipAutoPrompt = (skip: boolean) => {
    setStats((old) => {
      const next = { ...old, skipAutoPrompt: skip };
      saveSetPieceTrainingStats(next);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/88 p-3 sm:p-4">
      <div className="w-full max-w-5xl max-h-[94vh] flex flex-col rounded-2xl bg-[#0a1216] border border-emerald-400/35 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#070d10] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-xl text-white truncate">
                  Treino de Pênaltis e Faltas
                </h2>
                <span className="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                  {roundLabel}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                <ClubCrest club={userClub} size={16} />
                <span className="font-semibold text-slate-200">{userClub.shortName}</span>
                <span>vs</span>
                <ClubCrest club={opponentClub} size={16} />
                <span className="font-semibold text-slate-200">{opponentClub.shortName}</span>
                <span className="hidden sm:inline">· {competitionName}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleModeChange('penalti')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                mode === 'penalti'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/6 hover:bg-white/12 text-slate-300 border border-white/10'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Pênaltis
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('falta')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                mode === 'falta'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/6 hover:bg-white/12 text-slate-300 border border-white/10'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Faltas
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 cursor-pointer ml-1"
              aria-label="Fechar treino"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Interactive Goal Canvas */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#06130e]">
              <svg
                ref={svgRef}
                viewBox="0 0 640 340"
                className="w-full h-auto block cursor-crosshair select-none"
                onClick={handleGoalPointer}
              >
                <defs>
                  <linearGradient id="spSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#07111a" />
                    <stop offset="65%" stopColor="#0c2026" />
                    <stop offset="100%" stopColor="#0d2b1f" />
                  </linearGradient>
                  <linearGradient id="spGrass" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d4f2b" />
                    <stop offset="45%" stopColor="#126636" />
                    <stop offset="100%" stopColor="#0a3c20" />
                  </linearGradient>
                  <pattern id="spNet" width="14" height="14" patternUnits="userSpaceOnUse">
                    <path d="M14 0H0V14" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
                  </pattern>
                </defs>

                {/* Stadium Night Backdrop */}
                <rect x="0" y="0" width="640" height="198" fill="url(#spSky)" />
                {/* Crowd tier silhouettes */}
                <rect x="0" y="88" width="640" height="90" fill="#09151c" opacity="0.9" />
                <rect x="0" y="138" width="640" height="40" fill="#0e2426" opacity="0.85" />
                {/* Floodlights */}
                <ellipse cx="105" cy="40" rx="48" ry="18" fill="#fef3c7" opacity="0.16" />
                <ellipse cx="535" cy="40" rx="48" ry="18" fill="#fef3c7" opacity="0.16" />
                {/* Advertising Board */}
                <rect x="0" y="182" width="640" height="16" fill="#0b1815" />
                <text x="72" y="193" fill="#34d399" fontSize="8" fontWeight="700" letterSpacing="1.6">
                  {competitionName.slice(0, 22).toUpperCase()}
                </text>
                <text x="488" y="193" fill="#fbbf24" fontSize="8" fontWeight="700" letterSpacing="1.6">
                  {roundLabel.slice(0, 18).toUpperCase()}
                </text>

                {/* Pitch Turf & Stripes */}
                <rect x="0" y="198" width="640" height="142" fill="url(#spGrass)" />
                <polygon points="0,230 640,230 640,256 0,256" fill="rgba(255,255,255,0.035)" />
                <polygon points="0,282 640,282 640,312 0,312" fill="rgba(255,255,255,0.04)" />
                {/* Goal Line & Penalty Area Lines */}
                <line x1="0" y1="198" x2="640" y2="198" stroke="rgba(255,255,255,0.85)" strokeWidth="2.4" />
                <polygon
                  points="86,198 554,198 628,332 12,332"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="2"
                />
                {/* 6-yard box */}
                <polygon
                  points="190,198 450,198 474,234 166,234"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.6"
                />
                {/* Penalty Spot */}
                <ellipse cx="320" cy="294" rx="7" ry="2.6" fill="rgba(255,255,255,0.88)" />

                {/* Goal Net & Frame */}
                <rect x={GOAL_LEFT} y={GOAL_TOP} width={GOAL_W} height={GOAL_H} fill="rgba(0,0,0,0.32)" />
                <rect x={GOAL_LEFT} y={GOAL_TOP} width={GOAL_W} height={GOAL_H} fill="url(#spNet)" />
                {netRipple && (
                  <circle
                    cx={netRipple.x}
                    cy={netRipple.y}
                    r={28 * netRipple.strength}
                    fill="rgba(52,211,153,0.28)"
                    stroke="#6ee7b7"
                    strokeWidth="2"
                  />
                )}
                {/* Posts & Crossbar */}
                <path
                  d={`M ${GOAL_LEFT} ${GOAL_BOTTOM} L ${GOAL_LEFT} ${GOAL_TOP} L ${GOAL_RIGHT} ${GOAL_TOP} L ${GOAL_RIGHT} ${GOAL_BOTTOM}`}
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth="6.5"
                  strokeLinejoin="round"
                />

                {/* Goalkeeper */}
                <g
                  transform={`translate(${gkPose.x}, ${gkPose.y}) rotate(${gkPose.tilt}, 0, -28)`}
                >
                  {/* Shadow */}
                  <ellipse cx="0" cy="3" rx="18" ry="4" fill="rgba(0,0,0,0.35)" />
                  {/* Legs */}
                  <rect x="-10" y="-22" width="7" height="22" rx="3" fill="#0f172a" />
                  <rect x="3" y="-22" width="7" height="22" rx="3" fill="#0f172a" />
                  {/* Jersey */}
                  <rect
                    x="-15"
                    y="-52"
                    width="30"
                    height="32"
                    rx="7"
                    fill={opponentClub.colors.gkColor || '#eab308'}
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                  {/* Arms & Gloves */}
                  <line x1="-14" y1="-44" x2="-34" y2="-56" stroke={opponentClub.colors.gkColor || '#eab308'} strokeWidth="6" strokeLinecap="round" />
                  <line x1="14" y1="-44" x2="34" y2="-56" stroke={opponentClub.colors.gkColor || '#eab308'} strokeWidth="6" strokeLinecap="round" />
                  <circle cx="-36" cy="-58" r="5" fill="#f8fafc" />
                  <circle cx="36" cy="-58" r="5" fill="#f8fafc" />
                  {/* Head */}
                  <circle cx="0" cy="-62" r="9.5" fill="#d9a077" stroke="#0f172a" strokeWidth="1.2" />
                </g>

                {/* Defensive Wall (Free Kicks only) */}
                {mode === 'falta' && (
                  <g transform={`translate(0, ${-wallJump})`}>
                    {[-36, -12, 12, 36].map((offsetX) => (
                      <g key={offsetX} transform={`translate(${wall.centerX + offsetX}, ${wall.bottomY})`}>
                        <ellipse cx="0" cy="3" rx="10" ry="3" fill="rgba(0,0,0,0.35)" />
                        <rect x="-7" y="-32" width="5.5" height="32" rx="2.5" fill={opponentClub.colors.shorts || '#111827'} />
                        <rect x="1.5" y="-32" width="5.5" height="32" rx="2.5" fill={opponentClub.colors.shorts || '#111827'} />
                        <rect
                          x="-10"
                          y="-66"
                          width="20"
                          height="36"
                          rx="5"
                          fill={opponentClub.colors.primary || '#dc2626'}
                          stroke="#0f172a"
                          strokeWidth="1.2"
                        />
                        <circle cx="0" cy="-76" r="7.5" fill="#d19a72" stroke="#0f172a" strokeWidth="1" />
                      </g>
                    ))}
                  </g>
                )}

                {/* Aim Crosshair */}
                {!isShooting && (
                  <g transform={`translate(${aimSvgX}, ${aimSvgY})`}>
                    <circle r="13" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="2" />
                    <circle r="3.5" fill="#fef08a" />
                    <line x1="-18" y1="0" x2="-9" y2="0" stroke="#34d399" strokeWidth="2" />
                    <line x1="9" y1="0" x2="18" y2="0" stroke="#34d399" strokeWidth="2" />
                    <line x1="0" y1="-18" x2="0" y2="-9" stroke="#34d399" strokeWidth="2" />
                    <line x1="0" y1="9" x2="0" y2="18" stroke="#34d399" strokeWidth="2" />
                  </g>
                )}

                {/* Dotted preview trajectory */}
                {!isShooting && (
                  (() => {
                    const start = getBallStart(mode, distance);
                    const cpx =
                      (start.x + aimSvgX) / 2 - (curve / 100) * (mode === 'penalti' ? 28 : 96);
                    const cpy =
                      Math.min(start.y, aimSvgY) - (mode === 'penalti' ? 24 + power * 0.22 : 52 + power * 0.42);
                    return (
                      <path
                        d={`M ${start.x} ${start.y} Q ${cpx} ${cpy} ${aimSvgX} ${aimSvgY}`}
                        fill="none"
                        stroke="rgba(251,191,36,0.55)"
                        strokeWidth="2"
                        strokeDasharray="6 6"
                      />
                    );
                  })()
                )}

                {/* Active Ball Trail */}
                {shotTrail.length > 1 && (
                  <polyline
                    points={shotTrail.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="rgba(254,240,138,0.68)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                )}

                {/* Ball */}
                <g transform={`translate(${ballPos.x}, ${ballPos.y}) scale(${ballPos.scale})`}>
                  <ellipse cx="0" cy="9" rx="10" ry="3.5" fill="rgba(0,0,0,0.42)" />
                  <circle cx="0" cy="0" r="10.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.6" />
                  <polygon points="0,-5 4.8,-1.5 3,4.2 -3,4.2 -4.8,-1.5" fill="#0f172a" />
                </g>
              </svg>

              {/* Result Feedback Banner */}
              {lastOutcome && (
                <div
                  className={`absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg border shadow-lg text-center min-w-[240px] ${
                    lastOutcome.outcome === 'goal' || lastOutcome.outcome === 'golaco'
                      ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-100'
                      : lastOutcome.outcome === 'post'
                      ? 'bg-amber-950/95 border-amber-400/70 text-amber-100'
                      : 'bg-rose-950/95 border-rose-400/70 text-rose-100'
                  }`}
                >
                  <div className="font-display font-extrabold text-lg leading-tight">
                    {lastOutcome.label}
                  </div>
                  <div className="text-[11px] opacity-90">{lastOutcome.detail}</div>
                </div>
              )}

              {/* Bottom hint strip */}
              <div className="px-3 py-1.5 bg-[#070d10] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
                  Clique no gol para ajustar a mira · Espaço ou botão abaixo para bater
                </span>
                <span className="font-mono-tabular text-slate-300">
                  {mode === 'penalti' ? '11m Oficial' : `Falta ${distance}m`}
                </span>
              </div>
            </div>

            {/* 5-Shot Round Tracker */}
            <div className="p-3 rounded-xl bg-[#070d10] border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Série ({roundGoals}/5)
                </span>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const attempt = roundAttempts[idx];
                    const scored = attempt && (attempt.outcome === 'goal' || attempt.outcome === 'golaco');
                    return (
                      <div
                        key={idx}
                        title={attempt?.label ?? 'Cobrança pendente'}
                        className={`w-7 h-7 rounded-md border flex items-center justify-center ${
                          !attempt
                            ? 'bg-white/5 border-white/10 text-slate-600'
                            : scored
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                            : attempt.outcome === 'post'
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                            : 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                        }`}
                      >
                        {!attempt ? (
                          <span className="text-[10px] font-mono-tabular">{idx + 1}</span>
                        ) : scored ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-400">Sequência: </span>
                  <span className="font-mono-tabular font-bold text-amber-300">{streak}</span>
                </div>
                <div>
                  <span className="text-slate-400">Recorde: </span>
                  <span className="font-mono-tabular font-bold text-emerald-300">{bestStreak}</span>
                </div>
                <div>
                  <span className="text-slate-400">Precisão: </span>
                  <span className="font-mono-tabular font-bold text-white">{activeAccuracy}%</span>
                </div>
                <div>
                  <span className="text-slate-400">Pts: </span>
                  <span className="font-mono-tabular font-bold text-sky-300">{points}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Controls Sidebar */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {/* Kicker Selection */}
            <div className="p-3.5 rounded-xl bg-[#070d10] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  Batedor Oficial
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-emerald-300">
                  Finalização {getKickerRating(activeTaker)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {topTakers.map((player) => {
                  const selected = activeTaker?.number === player.number;
                  return (
                    <button
                      key={`${player.number}-${player.name}`}
                      type="button"
                      disabled={isShooting}
                      onClick={() => setSelectedTakerNum(player.number)}
                      className={`px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                        selected
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-white'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="truncate">
                          #{player.number} {player.name.split(' ')[0]}
                        </span>
                        <span className="font-mono-tabular text-amber-300 ml-1">
                          {getKickerRating(player)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Free Kick Distance */}
            {mode === 'falta' && (
              <div className="p-3.5 rounded-xl bg-[#070d10] border border-white/10 space-y-2">
                <span className="block text-xs font-bold text-slate-200">
                  Distância da Falta
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { d: 18 as const, label: '18m Frontal' },
                    { d: 22 as const, label: '22m Meia-Lua' },
                    { d: 26 as const, label: '26m Diagonal' },
                  ]).map((opt) => (
                    <button
                      key={opt.d}
                      type="button"
                      disabled={isShooting}
                      onClick={() => handleDistanceChange(opt.d)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        distance === opt.d
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Power & Curve */}
            <div className="p-3.5 rounded-xl bg-[#070d10] border border-white/10 space-y-3.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-200">Força do Chute</span>
                  <span className="font-mono-tabular font-bold text-amber-300">{power}%</span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={100}
                  step={1}
                  disabled={isShooting}
                  value={power}
                  onChange={(e) => setPower(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                  <span>Colocado</span>
                  <span>Bomba</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-200">Efeito / Curva</span>
                  <span className="font-mono-tabular font-bold text-sky-300">
                    {curve === 0 ? 'Chapa Reta' : curve > 0 ? `Direita +${curve}` : `Esquerda ${curve}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  disabled={isShooting}
                  value={curve}
                  onChange={(e) => setCurve(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                  <span>← Esquerda</span>
                  <span>Reto</span>
                  <span>Direita →</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 mt-auto">
              <button
                type="button"
                disabled={isShooting}
                onClick={executeShot}
                className={`w-full py-3.5 rounded-xl font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 ${
                  mode === 'penalti'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                <Target className="w-5 h-5" />
                {isShooting
                  ? 'Em trajetória...'
                  : mode === 'penalti'
                  ? 'Bater Pênalti'
                  : 'Cobrar Falta'}
              </button>

              <button
                type="button"
                disabled={isShooting}
                onClick={() => {
                  setRoundAttempts([]);
                  setLastOutcome(null);
                  resetBallAndActors(mode, distance);
                }}
                className="w-full py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {roundComplete ? 'Nova Série de 5 Cobranças' : 'Reiniciar Bola / Série'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#070d10] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          {showAutoPromptToggle ? (
            <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(stats.skipAutoPrompt)}
                onChange={(e) => handleToggleSkipAutoPrompt(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-500 cursor-pointer"
              />
              Não abrir automaticamente antes dos mata-matas
            </label>
          ) : (
            <div className="text-[11px] text-slate-400">
              Dica: em jogos eliminatórios empatados, a decisão vai para prorrogação e pênaltis.
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Fechar
            </button>
            {onLaunchMatch && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchMatch();
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {launchMatchLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

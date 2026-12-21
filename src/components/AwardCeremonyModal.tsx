import React, { useEffect, useRef, useState } from 'react';
import { Award, Landmark, Sparkles, Trophy, X } from 'lucide-react';
import { Club, SeasonAwardWinners, TrophyTier } from '../types/football';
import { ClubCrest } from './ClubCrest';
import { Trophy3DViewer } from './Trophy3DViewer';

interface AwardCeremonyModalProps {
  open: boolean;
  championClub: Club;
  competitionName: string;
  shortCompetition: string;
  year: number;
  tier: TrophyTier;
  subtitle?: string;
  awards?: SeasonAwardWinners | null;
  playerHighlightName?: string;
  onOpenMuseum?: (clubId: string) => void;
  onClose: () => void;
}

interface OverlayRibbon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
  color: string;
  life: number;
  maxLife: number;
}

export const AwardCeremonyModal: React.FC<AwardCeremonyModalProps> = ({
  open,
  championClub,
  competitionName,
  shortCompetition,
  year,
  tier,
  subtitle,
  awards,
  playerHighlightName,
  onOpenMuseum,
  onClose,
}) => {
  const [liftSignal, setLiftSignal] = useState(0);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ribbonsRef = useRef<OverlayRibbon[]>([]);
  const spawnBurstRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) {
      setLiftSignal((s) => s + 1);
    }
  }, [open, championClub.id, competitionName, year]);

  // Full-modal celebratory confetti burst overlay synchronized with champion colors
  useEffect(() => {
    if (!open) {
      ribbonsRef.current = [];
      return;
    }
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let disposed = false;
    let lastTs = performance.now();

    const resize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = [
      '#fde047',
      '#fbbf24',
      championClub.colors.primary || '#16a34a',
      championClub.colors.secondary || '#f8fafc',
      '#ffffff',
      '#38bdf8',
    ];

    const spawnBurst = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const count = 95;
      for (let i = 0; i < count; i++) {
        const fromLeft = i % 2 === 0;
        const fromTop = i % 5 === 0;
        const maxLife = 3.2 + Math.random() * 1.8;
        ribbonsRef.current.push({
          x: fromTop ? Math.random() * w : fromLeft ? w * 0.08 : w * 0.92,
          y: fromTop ? -12 - Math.random() * 40 : h * (0.65 + Math.random() * 0.25),
          vx: fromTop
            ? (Math.random() - 0.5) * 140
            : (fromLeft ? 1 : -1) * (180 + Math.random() * 340),
          vy: fromTop ? 85 + Math.random() * 140 : -(320 + Math.random() * 380),
          w: i % 6 === 0 ? 14 : 7 + Math.random() * 5,
          h: i % 6 === 0 ? 4 : 4 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 3 + Math.random() * 7,
          color: palette[i % palette.length],
          life: maxLife,
          maxLife,
        });
      }
      if (ribbonsRef.current.length > 260) {
        ribbonsRef.current.splice(0, ribbonsRef.current.length - 260);
      }
    };

    spawnBurstRef.current = spawnBurst;
    spawnBurst();

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const list = ribbonsRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        r.life -= dt;
        if (r.life <= 0 || r.y > h + 40) {
          list.splice(i, 1);
          continue;
        }
        r.vy += 310 * dt;
        r.vx *= Math.pow(0.58, dt);
        r.vx += Math.sin(now * 0.004 + r.tilt) * 42 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.vrot * dt;
        r.tilt += r.vtilt * dt;

        const alpha = Math.min(1, r.life / 0.85) * 0.92;
        const scaleY = 0.25 + 0.75 * Math.abs(Math.cos(r.tilt));
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.rot);
        ctx.scale(1, scaleY);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = r.color;
        ctx.fillRect(-r.w * 0.5, -r.h * 0.5, r.w, r.h);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      spawnBurstRef.current = null;
      ribbonsRef.current = [];
    };
  }, [open, championClub.colors.primary, championClub.colors.secondary]);

  useEffect(() => {
    if (liftSignal > 1) {
      spawnBurstRef.current?.();
    }
  }, [liftSignal]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 overflow-hidden">
      {/* Subtle full-screen celebratory confetti overlay (non-blocking) */}
      <canvas
        ref={confettiCanvasRef}
        className="fixed inset-0 pointer-events-none z-50"
        aria-hidden="true"
      />

      <div className="relative z-40 w-full max-w-4xl rounded-2xl bg-[#0a1016] border border-amber-400/40 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Ceremony Header with warm dynamic stage accent */}
        <div
          className="px-6 py-4 bg-[#070b10] border-b border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0"
          style={{
            backgroundImage: `linear-gradient(110deg, rgba(251,191,36,0.16) 0%, rgba(7,11,16,0.98) 46%, ${championClub.colors.primary}22 100%)`,
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <ClubCrest club={championClub} size={52} />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                Cerimônia Oficial de Premiação · Temporada {year}
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white truncate">
                {championClub.name} — Campeão!
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {competitionName}
                {subtitle ? ` · ${subtitle}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Cerimônia de Premiação"
            className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive 3D Stage & Awards */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <Trophy3DViewer
            competitionName={competitionName}
            shortCompetition={shortCompetition}
            clubShortName={championClub.shortName}
            clubName={championClub.name}
            club={championClub}
            mvpName={playerHighlightName || awards?.mvpName}
            year={year}
            tier={tier}
            accentColor={championClub.colors.primary}
            secondaryColor={championClub.colors.secondary}
            heightClass="h-[310px] sm:h-[360px]"
            autoCelebrate
            ceremonyMode
            initialLightingMode="gala"
            liftSignal={liftSignal}
          />

          {playerHighlightName && (
            <div className="px-4 py-3 rounded-xl bg-[#070c11] border border-emerald-400/35 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-slate-200">
                  Destaque na Entrega da Taça:{' '}
                  <strong className="text-white">{playerHighlightName}</strong> ergue o troféu diante da torcida!
                </span>
              </div>
              <span className="font-mono-tabular text-amber-300 font-bold whitespace-nowrap">
                {year}
              </span>
            </div>
          )}

          {awards && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#070c11] border border-white/10 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                  Craque do Torneio
                </div>
                <div className="font-display font-bold text-lg text-white truncate">
                  {awards.mvpName}
                </div>
                <div className="font-mono-tabular text-emerald-400 font-semibold">
                  Nota média {awards.mvpRating.toFixed(1)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#070c11] border border-white/10 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                  Artilheiro Oficial
                </div>
                <div className="font-display font-bold text-lg text-white truncate">
                  {awards.topScorerName}
                </div>
                <div className="font-mono-tabular text-amber-300 font-semibold">
                  {awards.topScorerGoals} gol(s) marcados
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#070c11] border border-white/10 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">
                  Luva de Ouro
                </div>
                <div className="font-display font-bold text-lg text-white truncate">
                  {awards.goldenGloveName}
                </div>
                <div className="font-mono-tabular text-sky-300 font-semibold">
                  {awards.goldenGloveSaves} defesas decisivas
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-3.5 bg-[#070b10] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLiftSignal((s) => s + 1)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            Erguer Troféu Novamente (Confetes 3D)
          </button>

          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            {onOpenMuseum && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMuseum(championClub.id);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-amber-300 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Landmark className="w-4 h-4" />
                Visitar Museu de Taças
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4" />
              Concluir Premiação
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

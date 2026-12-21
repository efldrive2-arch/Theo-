import React, { useEffect, useState } from 'react';
import { Gamepad2, Laptop, Play, Smartphone, Tablet, Trophy, Volume2 } from 'lucide-react';
import { ControlDeviceProfile } from '../types/football';
import { audioSynth } from '../engine/audioSynth';

interface IntroSplashScreenProps {
  deviceProfile: ControlDeviceProfile;
  onChangeDeviceProfile: (profile: ControlDeviceProfile) => void;
  onEnterGame: () => void;
}

const DEVICE_OPTIONS: {
  id: ControlDeviceProfile;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'console', label: 'Console', sub: 'DualSense / Xbox', icon: Gamepad2 },
  { id: 'desktop', label: 'Computador', sub: 'Teclado & Mouse', icon: Laptop },
  { id: 'mobile', label: 'Celular', sub: 'Botões Touch', icon: Smartphone },
  { id: 'tablet', label: 'Tablet', sub: 'Tela Ampla Pro', icon: Tablet },
];

export const IntroSplashScreen: React.FC<IntroSplashScreenProps> = ({
  deviceProfile,
  onChangeDeviceProfile,
  onEnterGame,
}) => {
  const [stage, setStage] = useState<'brand' | 'reveal'>('brand');

  useEffect(() => {
    const timer = window.setTimeout(() => setStage('reveal'), 1350);
    return () => window.clearTimeout(timer);
  }, []);

  const handleEnter = () => {
    try {
      audioSynth.playWhistle('kickoff');
    } catch {
      // ignore audio unlock errors before first user gesture
    }
    onEnterGame();
  };

  return (
    <div className="relative w-full min-h-screen bg-[#040806] text-white overflow-hidden flex flex-col justify-between">
      {/* Iconic MSN Barcelona Celebration Photograph (Suárez, Messi & Neymar) */}
      <img
        src="/src/assets/images/msn_barcelona_celebration_1796757968544.jpg"
        alt="Suárez, Messi e Neymar comemorando abraçados pelo Barcelona no Mundial 26"
        referrerPolicy="no-referrer"
        className={`fixed inset-0 w-full h-full object-cover object-[50%_18%] transition-all duration-1000 pointer-events-none ${
          stage === 'reveal' ? 'opacity-95 scale-[1.02] animate-fc-tri' : 'opacity-15 scale-110 blur-sm'
        }`}
      />

      {/* Broadcast Contrast Scrims */}
      <div
        className="fixed inset-0 pointer-events-none transition-opacity duration-1000"
        style={{
          background:
            stage === 'reveal'
              ? 'linear-gradient(180deg, rgba(4,8,6,0.72) 0%, rgba(4,8,6,0.18) 38%, rgba(4,8,6,0.62) 72%, rgba(4,8,6,0.96) 100%)'
              : 'radial-gradient(circle at center, rgba(16,185,129,0.18) 0%, rgba(4,8,6,0.97) 70%)',
        }}
      />

      {/* Top MUNDIAL 26 Broadcast Intro Strip */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* MUNDIAL 26 Triangular Crest */}
          <div className="relative px-3.5 py-1.5 rounded-lg bg-[#08130e]/90 border border-emerald-400/55 overflow-hidden shadow-lg">
            <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-emerald-300/30 to-transparent animate-fc-shimmer pointer-events-none" />
            <div className="relative flex items-center gap-2">
              <svg viewBox="0 0 28 24" className="w-6 h-5 shrink-0" aria-hidden="true">
                <polygon points="14,2 26,22 2,22" fill="none" stroke="#10b981" strokeWidth="2.5" />
                <polygon points="14,8 20,19 8,19" fill="#fbbf24" />
              </svg>
              <span className="font-display font-black italic text-xl tracking-wider text-white">
                MUNDIAL <span className="text-emerald-400">26</span>
              </span>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Trophy className="w-3.5 h-3.5" />
            Futebol Mundial 3D
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-300 bg-black/55 border border-white/15 px-3 py-1.5 rounded-lg">
          <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Áudio Stadium 3D Pronto</span>
        </div>
      </header>

      {/* Center Animated MUNDIAL 26 -> MSN Barcelona Intro Stage */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 flex-1 grid items-center justify-items-center text-center">
        <div
          aria-hidden={stage !== 'brand'}
          className={`col-start-1 row-start-1 space-y-5 transition-all duration-700 ease-out ${
            stage === 'brand'
              ? 'opacity-100 scale-100 animate-fc-zoom'
              : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <div className="mx-auto w-24 h-24 rounded-2xl bg-[#091811] border-2 border-emerald-400 flex items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.45)] relative overflow-hidden">
            <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-fc-shimmer" />
            <svg viewBox="0 0 64 56" className="w-14 h-12">
              <polygon points="32,4 60,50 4,50" fill="none" stroke="#10b981" strokeWidth="4" />
              <polygon points="32,16 46,42 18,42" fill="#fbbf24" />
            </svg>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-[0.42em] text-emerald-300">
              APRESENTA
            </div>
            <h1 className="font-display font-black italic text-5xl sm:text-7xl tracking-tight text-white drop-shadow-[0_12px_30px_rgba(0,0,0,0.9)]">
              MUNDIAL <span className="text-emerald-400">26</span>
            </h1>
            <div className="font-display font-extrabold italic text-2xl sm:text-3xl tracking-widest text-amber-400">
              FUTEBOL MUNDIAL 3D
            </div>
          </div>
        </div>

        <div
          aria-hidden={stage !== 'reveal'}
          className={`col-start-1 row-start-1 w-full flex flex-col items-center justify-end min-h-[54vh] pb-2 transition-all duration-700 ease-out ${
            stage === 'reveal'
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        >
          {/* Title Lockup floating cleanly below the 3 superstars without covering their faces */}
          <div className="mt-auto space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-black/65 border border-amber-400/50 text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-300">
              <span>MUNDIAL 26</span>
              <span>×</span>
              <span>SUÁREZ · MESSI · NEYMAR</span>
            </div>
            <h1 className="font-display font-black italic text-5xl sm:text-7xl tracking-tight leading-none text-white drop-shadow-[0_8px_24px_rgba(0,0,0,0.95)]">
              MUNDIAL <span className="text-amber-400">26</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl mx-auto drop-shadow">
              Futebol Brasileiro, Copa do Mundo, Ultimate Team (Console, PC, Celular &amp; Tablet), Eleições e Mundo Aberto em 3D.
            </p>
          </div>
        </div>
      </main>

      {/* Bottom FIFA-Style Enter Bar + Device Profile Selector */}
      <footer className="relative z-10 max-w-5xl w-full mx-auto px-4 sm:px-6 pb-6 sm:pb-8 space-y-3 animate-menu-reveal" style={{ animationDelay: '120ms' }}>
        {/* Platform Selector */}
        <div className="rounded-xl bg-[#08100d]/92 border border-white/15 backdrop-blur-md p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
              Escolha seu Dispositivo / Controles do Ultimate Team &amp; Jogo 3D
            </span>
            <span className="text-[10px] text-slate-400">
              Botões adaptados na hora para cada tela
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEVICE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = deviceProfile === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDeviceProfile(opt.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-white border-white/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-slate-950' : 'text-emerald-400'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{opt.label}</div>
                    <div className={`text-[10px] truncate ${active ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                      {opt.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Required Click-Button to Enter (FIFA / EA Sports FC Opening Style) */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleEnter}
            className="relative overflow-hidden w-full sm:w-auto min-w-[300px] flex items-center justify-center gap-3 px-10 py-4 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400 hover:brightness-110 text-slate-950 font-display font-black italic text-xl tracking-wider uppercase shadow-[0_12px_36px_rgba(16,185,129,0.45)] cursor-pointer transition-transform active:scale-[0.98]"
          >
            <div className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-fc-shimmer pointer-events-none" />
            <Play className="w-5 h-5 fill-current shrink-0 relative z-10" />
            <span className="relative z-10">CLIQUE AQUI PARA ENTRAR</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

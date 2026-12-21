import React, { useEffect } from 'react';
import { Gamepad2, Play, Sparkles } from 'lucide-react';
import { CONSOLE_PRODUCTS_BY_ID } from '../data/consoleStoreUtils';
import { audioSynth } from '../engine/audioSynth';
import { ConsoleModelId } from '../types/football';

interface ConsoleBootOverlayProps {
  consoleId: ConsoleModelId;
  onFinish: () => void;
}

export const ConsoleBootOverlay: React.FC<ConsoleBootOverlayProps> = ({
  consoleId,
  onFinish,
}) => {
  const product = CONSOLE_PRODUCTS_BY_ID[consoleId];

  useEffect(() => {
    audioSynth.playConsoleBoot(consoleId);
    const timer = window.setTimeout(onFinish, 1550);
    return () => window.clearTimeout(timer);
  }, [consoleId, onFinish]);

  const theme =
    consoleId === 'ps5'
      ? {
          bg: 'from-[#060913] via-[#0b132b] to-[#050811]',
          accentText: 'text-sky-300',
          border: 'border-sky-400/40',
          label: 'PlayStation®5 · DualSense 4K HDR 120Hz',
        }
      : consoleId === 'xbox_series_x'
      ? {
          bg: 'from-[#060c09] via-[#0a1a11] to-[#040806]',
          accentText: 'text-emerald-300',
          border: 'border-emerald-400/40',
          label: 'Xbox Series X · 12 TFLOPS Quick Resume',
        }
      : {
          bg: 'from-[#140709] via-[#220a0d] to-[#0b0709]',
          accentText: 'text-rose-300',
          border: 'border-rose-400/40',
          label: 'Nintendo Switch™ OLED · Modo Portátil & TV',
        };

  return (
    <div
      className={`fixed inset-0 z-50 bg-gradient-to-br ${theme.bg} text-white flex items-center justify-center p-6`}
    >
      <div
        className={`max-w-xl w-full rounded-2xl bg-black/55 border ${theme.border} p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 shadow-2xl`}
      >
        <div className="w-40 aspect-[4/3] rounded-xl overflow-hidden bg-[#141416] border border-white/15 shrink-0">
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div className={`text-[11px] font-bold uppercase tracking-[0.16em] ${theme.accentText}`}>
            {theme.label}
          </div>
          <h2 className="font-display font-black text-3xl leading-none text-white">
            Iniciando {product.name}
          </h2>
          <p className="text-xs text-slate-300 flex items-center justify-center sm:justify-start gap-2">
            <Gamepad2 className={`w-4 h-4 ${theme.accentText} shrink-0`} />
            <span>
              Botões nativos: {product.buttonScheme.pass} · {product.buttonScheme.shoot} ·{' '}
              {product.buttonScheme.through} · {product.buttonScheme.sprint}
            </span>
          </p>
          <div className="pt-1 flex items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-slate-950 font-extrabold text-xs cursor-pointer hover:bg-slate-200"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Entrar Agora
            </button>
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              Modo Console Realista Ativo
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

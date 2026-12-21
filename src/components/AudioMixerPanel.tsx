import React, { useEffect, useState } from 'react';
import { Moon, Music, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import {
  audioSynth,
  AudioMixerSettings,
  DEFAULT_AUDIO_MIXER,
} from '../engine/audioSynth';

interface AudioMixerPanelProps {
  compact?: boolean;
}

export const AudioMixerPanel: React.FC<AudioMixerPanelProps> = ({ compact = false }) => {
  const [mixer, setMixer] = useState<AudioMixerSettings>(() => audioSynth.getMixerSettings());

  useEffect(() => {
    return audioSynth.subscribeMixer(setMixer);
  }, []);

  const update = (patch: Partial<AudioMixerSettings>) => {
    audioSynth.setMixerSettings(patch);
  };

  return (
    <div
      className={`rounded-xl bg-[#080e11] border border-white/10 ${
        compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
            Mixer de Áudio · Sem Misturar
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => audioSynth.applyNightQuietMode()}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-200 text-[11px] font-bold cursor-pointer"
            title="Silencia hinos, reduz efeitos e deixa narração bem baixa para não atrapalhar ninguém dormindo"
          >
            <Moon className="w-3 h-3" />
            Modo Silencioso (Noite)
          </button>

          <button
            type="button"
            onClick={() => update(DEFAULT_AUDIO_MIXER)}
            className="flex items-center gap-1 px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-slate-300 text-[11px] font-semibold cursor-pointer"
            title="Restaurar volumes padrão"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 3 Independent Channel Volume Sliders */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-amber-300">Volume da Narração</span>
            <span className="font-mono-tabular font-bold text-white">
              {mixer.narrationVolume <= 0.01 ? 'Mudo' : `${Math.round(mixer.narrationVolume * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={mixer.narrationVolume}
            onChange={(e) => update({ narrationVolume: Number(e.target.value) })}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" />
              Volume dos Hinos &amp; Cantos
            </span>
            <span className="font-mono-tabular font-bold text-white">
              {!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01
                ? 'Desligado'
                : `${Math.round(mixer.anthemVolume * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={!mixer.anthemsEnabled}
            value={mixer.anthemsEnabled ? mixer.anthemVolume : 0}
            onChange={(e) => update({ anthemVolume: Number(e.target.value) })}
            className="w-full accent-emerald-400 disabled:opacity-40 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-sky-300">Volume de Campo &amp; Torcida</span>
            <span className="font-mono-tabular font-bold text-white">
              {mixer.effectsVolume <= 0.01 ? 'Mudo' : `${Math.round(mixer.effectsVolume * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={mixer.effectsVolume}
            onChange={(e) => update({ effectsVolume: Number(e.target.value) })}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Explicit User Choices for Anthems & Anti-Overlap */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <div className="min-w-0">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              {mixer.anthemsEnabled ? (
                <Music className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              )}
              Permitir Hinos &amp; Cantos
            </span>
            <span className="block text-[10px] text-slate-400">
              Desligue aqui se não quiser nenhum hino tocando
            </span>
          </div>
          <input
            type="checkbox"
            checked={mixer.anthemsEnabled}
            onChange={(e) => update({ anthemsEnabled: e.target.checked })}
            className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
          />
        </label>

        {mixer.anthemsEnabled && (
          <>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-200 block">
                  Tocar Hino Automático na Entrada
                </span>
                <span className="block text-[10px] text-slate-400">
                  Desmarcado = só toca quando você clicar para ouvir
                </span>
              </div>
              <input
                type="checkbox"
                checked={mixer.autoPlayAnthemOnIntro}
                onChange={(e) => update({ autoPlayAnthemOnIntro: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-200 block">
                  Cantos Automáticos Durante o Jogo
                </span>
                <span className="block text-[10px] text-slate-400">
                  Desmarcado = torcida não dispara música sozinha
                </span>
              </div>
              <input
                type="checkbox"
                checked={mixer.autoChantsInMatch}
                onChange={(e) => update({ autoChantsInMatch: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-amber-200 block">
                  Cânticos Automáticos nos Gols
                </span>
                <span className="block text-[10px] text-slate-400">
                  Toca o cântico de gol do clube sem cortar a narração
                </span>
              </div>
              <input
                type="checkbox"
                checked={mixer.autoGoalChants}
                onChange={(e) => update({ autoGoalChants: e.target.checked })}
                className="w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-orange-200 block">
                  Cânticos em Momentos de Pressão
                </span>
                <span className="block text-[10px] text-slate-400">
                  Reage a escanteios, traves, defesas e pressão na área
                </span>
              </div>
              <input
                type="checkbox"
                checked={mixer.autoPressureChants}
                onChange={(e) => update({ autoPressureChants: e.target.checked })}
                className="w-4 h-4 accent-orange-400 cursor-pointer shrink-0"
              />
            </label>
          </>
        )}

        <label className="flex items-center justify-between gap-2 cursor-pointer pt-1">
          <div className="min-w-0">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Não Misturar Hinos com Narração
            </span>
            <span className="block text-[10px] text-slate-400">
              Impede hino e locutor falarem ao mesmo tempo
            </span>
          </div>
          <input
            type="checkbox"
            checked={mixer.neverOverlapAudio}
            onChange={(e) => update({ neverOverlapAudio: e.target.checked })}
            className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
          />
        </label>
      </div>
    </div>
  );
};

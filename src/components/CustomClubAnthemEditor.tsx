import React, { useEffect, useState } from 'react';
import {
  Check,
  Flame,
  Mic,
  Music,
  Play,
  Shuffle,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  ANTHEM_NOTE_PALETTE,
  ANTHEM_STYLE_PRESETS,
  buildDefaultCustomClubAnthem,
  buildDefaultGoalChant,
  buildDefaultPressureChant,
  CHANT_DRUM_STYLE_OPTIONS,
  CHANT_MOTIF_OPTIONS,
} from '../data/clubCulture';
import { audioSynth } from '../engine/audioSynth';
import { CustomChantEntry, CustomClubAnthem } from '../types/football';

interface CustomClubAnthemEditorProps {
  clubName: string;
  shortName: string;
  city?: string;
  stadium?: string;
  value: CustomClubAnthem;
  onChange: (next: CustomClubAnthem) => void;
  mode?: 'inline' | 'modal';
  onSaveModal?: (next: CustomClubAnthem) => void;
  onCloseModal?: () => void;
}

const LYRIC_TEMPLATES: ((p: {
  name: string;
  short: string;
  city: string;
  stadium: string;
}) => string[])[] = [
  ({ name, short, city, stadium }) => [
    `Salve, salve o ${name}, orgulho eterno de ${city}!`,
    `Com raça e coração na ponta da chuteira, nossa bandeira vai brilhar!`,
    `Em ${stadium} a torcida canta forte: ${short} até vencer!`,
  ],
  ({ name, short, city, stadium }) => [
    `Avante ${name}! Gigante aguerrido de ${city}!`,
    `Das arquibancadas de ${stadium} nasce um grito de campeão!`,
    `Pra cima deles, ${short}! Nossa história é feita de glória e paixão!`,
  ],
  ({ name, short, city, stadium }) => [
    `Quando entra em campo o ${name}, ${city} inteira para pra cantar!`,
    `Camisa pesada, torcida fiel, em ${stadium} ninguém vai nos parar!`,
    `Vai pra cima, ${short}! Com garra e amor até o apito final!`,
  ],
];

export const CustomClubAnthemEditor: React.FC<CustomClubAnthemEditorProps> = ({
  clubName,
  shortName,
  city,
  stadium,
  value,
  onChange,
  mode = 'inline',
  onSaveModal,
  onCloseModal,
}) => {
  const [activeTab, setActiveTab] = useState<'hino' | 'gol' | 'pressao'>('hino');
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isSpeakingLyrics, setIsSpeakingLyrics] = useState(false);
  const [lyricVariantIdx, setLyricVariantIdx] = useState(0);
  const [goalLyricIdx, setGoalLyricIdx] = useState(0);
  const [pressureLyricIdx, setPressureLyricIdx] = useState(0);

  useEffect(() => {
    return () => {
      audioSynth.stopAnthem();
    };
  }, []);

  const safeName = clubName.trim() || 'Meu Clube FC';
  const safeShort = shortName.trim().toUpperCase() || safeName.slice(0, 3).toUpperCase();
  const safeCity = city?.trim() || 'Brasil';
  const safeStadium = stadium?.trim() || `Arena ${safeName}`;

  const melody =
    value.melodyHz.length >= 8
      ? value.melodyHz.slice(0, 8)
      : [...value.melodyHz, ...ANTHEM_STYLE_PRESETS[0].melodyHz].slice(0, 8);

  const handleGenerateLyrics = () => {
    const nextIdx = (lyricVariantIdx + 1) % LYRIC_TEMPLATES.length;
    setLyricVariantIdx(nextIdx);
    const verses = LYRIC_TEMPLATES[nextIdx]({
      name: safeName,
      short: safeShort,
      city: safeCity,
      stadium: safeStadium,
    });
    onChange({
      ...value,
      title: value.title.trim() ? value.title : `Hino Oficial do ${safeName}`,
      chantName: value.chantName.trim() ? value.chantName : `Nação ${safeShort} · ${safeStadium}`,
      lyrics: verses,
    });
  };

  const handleCycleNote = (slotIdx: number, delta = 1) => {
    const currentHz = melody[slotIdx] ?? ANTHEM_NOTE_PALETTE[0].hz;
    let closestIdx = 0;
    let bestDiff = Infinity;
    ANTHEM_NOTE_PALETTE.forEach((n, idx) => {
      const diff = Math.abs(n.hz - currentHz);
      if (diff < bestDiff) {
        bestDiff = diff;
        closestIdx = idx;
      }
    });
    const nextIdx =
      (closestIdx + delta + ANTHEM_NOTE_PALETTE.length) % ANTHEM_NOTE_PALETTE.length;
    const nextHz = ANTHEM_NOTE_PALETTE[nextIdx].hz;
    const nextMelody = melody.map((hz, idx) => (idx === slotIdx ? nextHz : hz));
    onChange({ ...value, melodyHz: nextMelody });
    audioSynth.playAnthemNotePreview(nextHz);
  };

  const handleRandomizeMelody = () => {
    const harmonicChoices = [0, 2, 4, 5, 7, 8, 9];
    const nextMelody = Array.from({ length: 8 }, (_, idx) => {
      if (idx === 0) return ANTHEM_NOTE_PALETTE[0].hz;
      if (idx === 7) return ANTHEM_NOTE_PALETTE[4].hz;
      const pick = harmonicChoices[Math.floor(Math.random() * harmonicChoices.length)];
      return ANTHEM_NOTE_PALETTE[pick].hz;
    });
    onChange({ ...value, melodyHz: nextMelody });
    audioSynth.playAnthemNotePreview(nextMelody[2]);
  };

  const handleTogglePlayAnthem = async () => {
    if (isPlayingPreview) {
      audioSynth.stopAnthem();
      setIsPlayingPreview(false);
      return;
    }
    if (audioSynth.isMuted()) {
      audioSynth.setMuted(false);
    }
    const mixer = audioSynth.getMixerSettings();
    if (!mixer.anthemsEnabled || mixer.anthemVolume <= 0.05) {
      audioSynth.setMixerSettings({ anthemsEnabled: true, anthemVolume: 0.7 });
    }
    setIsPlayingPreview(true);
    await audioSynth.playRealAnthem({
      preferSynth: true,
      melodyHz: melody,
      bpm: value.bpm,
      query: value.title,
    });
  };

  const handleSpeakLyrics = () => {
    if (isSpeakingLyrics) {
      audioSynth.stopNarration();
      setIsSpeakingLyrics(false);
      return;
    }
    if (audioSynth.isMuted()) {
      audioSynth.setMuted(false);
    }
    const text = value.lyrics.filter(Boolean).join('. ');
    if (!text) return;
    setIsSpeakingLyrics(true);
    audioSynth.speakPtBr(text, true, true);
    window.setTimeout(() => {
      setIsSpeakingLyrics(false);
    }, Math.min(12000, Math.max(3500, text.length * 75)));
  };

  const goalChant: CustomChantEntry =
    value.goalChant ??
    buildDefaultGoalChant({ name: safeName, shortName: safeShort, stadium: safeStadium });
  const pressureChant: CustomChantEntry =
    value.pressureChant ??
    buildDefaultPressureChant({ name: safeName, shortName: safeShort, stadium: safeStadium });

  const updateChant = (kind: 'gol' | 'pressao', patch: Partial<CustomChantEntry>) => {
    if (kind === 'gol') {
      onChange({ ...value, goalChant: { ...goalChant, ...patch } });
    } else {
      onChange({ ...value, pressureChant: { ...pressureChant, ...patch } });
    }
  };

  const handlePreviewChant = async (kind: 'gol' | 'pressao') => {
    if (isPlayingPreview) {
      audioSynth.stopAnthem();
      setIsPlayingPreview(false);
      return;
    }
    if (audioSynth.isMuted()) {
      audioSynth.setMuted(false);
    }
    const mixer = audioSynth.getMixerSettings();
    if (!mixer.anthemsEnabled || mixer.anthemVolume <= 0.05) {
      audioSynth.setMixerSettings({ anthemsEnabled: true, anthemVolume: 0.72 });
    }
    const target = kind === 'gol' ? goalChant : pressureChant;
    setIsPlayingPreview(true);
    await audioSynth.playTorcidaSong({
      title: target.title,
      bpm: target.bpm,
      drumStyle: target.drumStyle,
      motif: target.motif,
      energy: kind === 'gol' ? 'goal' : 'pressure',
      durationSec: 7.5,
      skipStopNarration: true,
    });
    window.setTimeout(() => {
      setIsPlayingPreview(false);
    }, 7600);
  };

  const handleAutoChantLyrics = (kind: 'gol' | 'pressao') => {
    if (kind === 'gol') {
      const variants = [
        `Olê, olê, olê, olê! É gol do ${safeName}! Treme o chão em ${safeStadium}!`,
        `Balançou a rede! Explode ${safeStadium}! Ninguém segura o ${safeShort}!`,
        `Gol, gol, gol do ${safeShort}! A arquibancada enlouqueceu em ${safeCity}!`,
      ];
      const next = (goalLyricIdx + 1) % variants.length;
      setGoalLyricIdx(next);
      updateChant('gol', { lyrics: variants[next] });
    } else {
      const variants = [
        `Vamos ${safeShort}, não para de lutar! O ${safeStadium} virou caldeirão!`,
        `Empurra, empurra! Pra cima deles, ${safeName}! A torcida joga junto!`,
        `É hora de pressionar! Canta forte ${safeCity}! Raça ${safeShort} até o gol sair!`,
      ];
      const next = (pressureLyricIdx + 1) % variants.length;
      setPressureLyricIdx(next);
      updateChant('pressao', { lyrics: variants[next] });
    }
  };

  const renderChantTab = (kind: 'gol' | 'pressao') => {
    const isGoal = kind === 'gol';
    const chant = isGoal ? goalChant : pressureChant;
    const accentBorder = isGoal ? 'border-amber-400/50' : 'border-orange-400/50';
    const accentBg = isGoal ? 'bg-amber-500/15' : 'bg-orange-500/15';
    const accentText = isGoal ? 'text-amber-300' : 'text-orange-300';
    const accentBtn = isGoal
      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
      : 'bg-orange-500 hover:bg-orange-400 text-slate-950';

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
              {isGoal ? (
                <Trophy className="w-4 h-4 text-amber-400" />
              ) : (
                <Flame className="w-4 h-4 text-orange-400" />
              )}
              {isGoal ? 'Cântico de Gol Personalizado' : 'Cântico de Pressão da Arquibancada'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {isGoal
                ? 'Explode automaticamente após cada gol do seu clube nas partidas 3D.'
                : 'Entra em escanteios, bolas na trave, defesas difíceis e pressão no campo de ataque.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handlePreviewChant(kind)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              isPlayingPreview ? 'bg-rose-500 hover:bg-rose-400 text-white' : accentBtn
            }`}
          >
            {isPlayingPreview ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar Cântico
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Ouvir Cântico
              </>
            )}
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Título do Cântico
          </label>
          <input
            value={chant.title}
            onChange={(e) => updateChant(kind, { title: e.target.value.slice(0, 58) })}
            placeholder={
              isGoal
                ? `Ex: Gol do ${safeShort}! Explode ${safeStadium}!`
                : `Ex: Pressão Total do ${safeShort}!`
            }
            className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-300">Motivo Musical &amp; Coro</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CHANT_MOTIF_OPTIONS.map((opt) => {
              const active = chant.motif === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateChant(kind, { motif: opt.id })}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    active
                      ? `${accentBg} ${accentBorder} text-white`
                      : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-[11px] font-extrabold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-300">Bateria da Torcida</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CHANT_DRUM_STYLE_OPTIONS.map((opt) => {
              const active = chant.drumStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateChant(kind, { drumStyle: opt.id })}
                  className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                    active
                      ? `${accentBg} ${accentBorder} text-white`
                      : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-[11px] font-bold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Volume2 className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
          <span className="text-[11px] text-slate-300 font-semibold whitespace-nowrap">
            Ritmo (BPM):
          </span>
          <input
            type="range"
            min={108}
            max={152}
            step={2}
            value={chant.bpm}
            onChange={(e) => updateChant(kind, { bpm: Number(e.target.value) })}
            className="flex-1 accent-amber-400 cursor-pointer"
          />
          <span className="text-xs font-mono-tabular font-bold text-white w-12 text-right">
            {chant.bpm}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-300">
              Grito / Letra da Torcida
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAutoChantLyrics(kind)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-[11px] font-bold text-amber-300 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                Gerar Grito
              </button>
              <button
                type="button"
                onClick={() =>
                  updateChant(
                    kind,
                    isGoal
                      ? buildDefaultGoalChant({
                          name: safeName,
                          shortName: safeShort,
                          stadium: safeStadium,
                        })
                      : buildDefaultPressureChant({
                          name: safeName,
                          shortName: safeShort,
                          stadium: safeStadium,
                        })
                  )
                }
                className="px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-[10px] font-semibold text-slate-300 cursor-pointer"
              >
                Restaurar
              </button>
            </div>
          </div>
          <textarea
            rows={2}
            value={chant.lyrics}
            onChange={(e) => updateChant(kind, { lyrics: e.target.value.slice(0, 180) })}
            placeholder={
              isGoal
                ? `Escreva o grito de gol do ${safeName}...`
                : `Escreva o grito de pressão do ${safeName}...`
            }
            className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white leading-relaxed focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>
    );
  };

  const tabSwitcher = (
    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#070b0e] border border-white/10">
      <button
        type="button"
        onClick={() => {
          audioSynth.stopAnthem();
          setIsPlayingPreview(false);
          setActiveTab('hino');
        }}
        className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
          activeTab === 'hino'
            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
            : 'border border-transparent text-slate-400 hover:text-white'
        }`}
      >
        <Music className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Hino Oficial</span>
      </button>
      <button
        type="button"
        onClick={() => {
          audioSynth.stopAnthem();
          setIsPlayingPreview(false);
          setActiveTab('gol');
        }}
        className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
          activeTab === 'gol'
            ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
            : 'border border-transparent text-slate-400 hover:text-white'
        }`}
      >
        <Trophy className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Cântico de Gol</span>
      </button>
      <button
        type="button"
        onClick={() => {
          audioSynth.stopAnthem();
          setIsPlayingPreview(false);
          setActiveTab('pressao');
        }}
        className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
          activeTab === 'pressao'
            ? 'bg-orange-500/20 border border-orange-400/50 text-orange-200'
            : 'border border-transparent text-slate-400 hover:text-white'
        }`}
      >
        <Flame className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Cântico de Pressão</span>
      </button>
    </div>
  );

  const hinoBody = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Music className="w-4 h-4 text-emerald-400" />
            Hino Oficial do Clube
          </h3>
          <p className="text-[11px] text-slate-400">
            Crie o título, a letra da torcida, o ritmo e a melodia oficial para tocar na abertura e na Biblioteca de Hinos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlayAnthem}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
              isPlayingPreview
                ? 'bg-rose-500 hover:bg-rose-400 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {isPlayingPreview ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar Hino
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Tocar Hino
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSpeakLyrics}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
              isSpeakingLyrics
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-[#080e11] hover:bg-white/10 text-sky-300 border-sky-400/35'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            {isSpeakingLyrics ? 'Parar Voz' : 'Narrar Letra'}
          </button>
        </div>
      </div>

      {/* Title & Chant Name */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Título do Hino
          </label>
          <input
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value.slice(0, 54) })}
            placeholder={`Ex: Hino Oficial do ${safeName}`}
            className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Nome da Torcida / Canto
          </label>
          <input
            value={value.chantName}
            onChange={(e) => onChange({ ...value, chantName: e.target.value.slice(0, 54) })}
            placeholder={`Ex: Nação ${safeShort} · ${safeStadium}`}
            className="w-full px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Style Presets & BPM */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">Estilo Musical &amp; Arranjo</span>
          <span className="text-[11px] font-mono-tabular font-bold text-amber-300">
            {value.bpm} BPM
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ANTHEM_STYLE_PRESETS.map((preset) => {
            const active = value.styleId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    styleId: preset.id,
                    bpm: preset.bpm,
                    drumStyle: preset.drumStyle,
                    melodyHz: [...preset.melodyHz],
                  })
                }
                className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-[11px] font-extrabold">{preset.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{preset.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-[11px] text-slate-300 font-semibold whitespace-nowrap">
            Ritmo (BPM):
          </span>
          <input
            type="range"
            min={92}
            max={146}
            step={2}
            value={value.bpm}
            onChange={(e) => onChange({ ...value, bpm: Number(e.target.value) })}
            className="flex-1 accent-emerald-500 cursor-pointer"
          />
          <span className="text-xs font-mono-tabular font-bold text-white w-12 text-right">
            {value.bpm}
          </span>
        </div>
      </div>

      {/* Interactive 8-Note Melody Sequencer */}
      <div className="p-3 rounded-lg bg-[#080e11] border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            Melodia do Hino (clique nas notas para alterar e ouvir)
          </span>
          <button
            type="button"
            onClick={handleRandomizeMelody}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 text-[11px] font-bold text-amber-300 cursor-pointer"
          >
            <Shuffle className="w-3 h-3" />
            Nova Melodia
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {melody.map((hz, idx) => {
            const noteIdx = ANTHEM_NOTE_PALETTE.reduce((best, n, nIdx) => {
              return Math.abs(n.hz - hz) < Math.abs(ANTHEM_NOTE_PALETTE[best].hz - hz)
                ? nIdx
                : best;
            }, 0);
            const note = ANTHEM_NOTE_PALETTE[noteIdx];
            const barHeight = 22 + Math.round((noteIdx / (ANTHEM_NOTE_PALETTE.length - 1)) * 34);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCycleNote(idx, 1)}
                title={`Nota ${idx + 1}: ${note.label} (clique para mudar)`}
                className="flex flex-col items-center justify-end p-1.5 rounded-lg bg-[#0d161b] hover:bg-[#132128] border border-white/10 hover:border-emerald-400/50 cursor-pointer transition-colors h-[78px]"
              >
                <div
                  className="w-full rounded-sm bg-emerald-400/80 mb-1.5 transition-all"
                  style={{ height: `${barHeight}px` }}
                />
                <span className="text-[10px] font-mono-tabular font-bold text-white">
                  {note.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lyrics Editor */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-300">
            Letra Oficial do Hino (1 verso por linha)
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateLyrics}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-[11px] font-bold text-amber-300 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Gerar Letra Automática
            </button>
            <button
              type="button"
              onClick={() =>
                onChange(
                  buildDefaultCustomClubAnthem({
                    name: safeName,
                    shortName: safeShort,
                    city: safeCity,
                    stadium: safeStadium,
                    styleId: value.styleId,
                  })
                )
              }
              className="px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-[10px] font-semibold text-slate-300 cursor-pointer"
            >
              Restaurar Padrão
            </button>
          </div>
        </div>
        <textarea
          rows={3}
          value={value.lyrics.join('\n')}
          onChange={(e) => {
            const lines = e.target.value.split('\n').slice(0, 6);
            onChange({ ...value, lyrics: lines });
          }}
          placeholder={`Escreva os versos do hino do ${safeName}...`}
          className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white leading-relaxed focus:outline-none focus:border-emerald-500"
        />
      </div>
    </div>
  );

  const editorBody = (
    <div className="space-y-4">
      {tabSwitcher}
      {activeTab === 'hino' ? hinoBody : renderChantTab(activeTab)}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4">
        <div className="w-full max-w-2xl rounded-2xl bg-[#0b1317] border border-emerald-400/35 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
          <div className="px-5 py-3.5 bg-[#080e11] border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-emerald-400" />
              <span className="font-display font-extrabold text-lg text-white">
                Compositor de Hino · {safeName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                audioSynth.stopAnthem();
                onCloseModal?.();
              }}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5">{editorBody}</div>

          <div className="px-5 py-3 bg-[#080e11] border-t border-white/10 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                audioSynth.stopAnthem();
                onCloseModal?.();
              }}
              className="px-4 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                audioSynth.stopAnthem();
                const cleanedLyrics = value.lyrics.map((l) => l.trim()).filter(Boolean);
                onSaveModal?.({
                  ...value,
                  title: value.title.trim() || `Hino Oficial do ${safeName}`,
                  chantName: value.chantName.trim() || `Nação ${safeShort} · ${safeStadium}`,
                  lyrics:
                    cleanedLyrics.length > 0
                      ? cleanedLyrics
                      : buildDefaultCustomClubAnthem({
                          name: safeName,
                          shortName: safeShort,
                          city: safeCity,
                          stadium: safeStadium,
                        }).lyrics,
                  goalChant: {
                    ...goalChant,
                    title: goalChant.title.trim() || `Gol do ${safeShort}!`,
                    lyrics:
                      goalChant.lyrics.trim() ||
                      buildDefaultGoalChant({
                        name: safeName,
                        shortName: safeShort,
                        stadium: safeStadium,
                      }).lyrics,
                  },
                  pressureChant: {
                    ...pressureChant,
                    title: pressureChant.title.trim() || `Pressão Total do ${safeShort}!`,
                    lyrics:
                      pressureChant.lyrics.trim() ||
                      buildDefaultPressureChant({
                        name: safeName,
                        shortName: safeShort,
                        stadium: safeStadium,
                      }).lyrics,
                  },
                });
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Salvar Hino e Cânticos
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5">{editorBody}</div>
  );
};

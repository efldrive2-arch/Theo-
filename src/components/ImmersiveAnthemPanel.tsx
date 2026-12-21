import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Headphones,
  ListMusic,
  Loader2,
  MapPin,
  Moon,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  Square,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { CLUBS } from '../data/brazilianFootball';
import {
  AnthemVariant,
  BRAZIL_NATIONAL_ANTHEMS,
  ClubAnthem,
  getClubAnthem,
  getStateAnthem,
} from '../data/clubCulture';
import {
  AnthemPlaybackState,
  audioSynth,
  AudioMixerSettings,
  IntroAnthemMode,
  StadiumAcousticPreset,
} from '../engine/audioSynth';
import { Club } from '../types/football';
import { ClubCrest } from './ClubCrest';

export interface ImmersiveAnthemPanelProps {
  homeClub: Club;
  awayClub?: Club | null;
  contextLabel?: string;
  variant?: 'embedded' | 'floating';
  defaultAcousticPreset?: StadiumAcousticPreset;
  onPlayAnthem?: (
    anthem: ClubAnthem,
    side: 'home' | 'away',
    club?: Club
  ) => Promise<'real' | 'synth' | 'muted'> | void;
  onOpenFullCatalog?: () => void;
  onClose?: () => void;
}

const ACOUSTIC_PRESETS: {
  id: StadiumAcousticPreset;
  label: string;
  hint: string;
}[] = [
  { id: 'maracana_aberto', label: 'Maracanã', hint: 'Anel aberto com eco suave' },
  { id: 'caldeirao', label: 'Caldeirão', hint: 'Graves encorpados da arquibancada' },
  { id: 'tunel_eco', label: 'Túnel', hint: 'Reverberação fechada de saída' },
  { id: 'transmissao_tv', label: 'TV HD', hint: 'Áudio limpo e cristalino' },
];

const INTRO_MODE_OPTIONS: { id: IntroAnthemMode; label: string }[] = [
  { id: 'club_home', label: 'Clube Mandante' },
  { id: 'club_away', label: 'Clube Visitante' },
  { id: 'national', label: 'Hino Nacional (BR)' },
  { id: 'state', label: 'Hino Estadual' },
];

const SPECTRUM_BAR_COUNT = 22;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export const ImmersiveAnthemPanel: React.FC<ImmersiveAnthemPanelProps> = ({
  homeClub,
  awayClub = null,
  contextLabel = 'Entrada em Campo 3D',
  variant = 'floating',
  defaultAcousticPreset,
  onPlayAnthem,
  onOpenFullCatalog,
  onClose,
}) => {
  const [mixer, setMixer] = useState<AudioMixerSettings>(() => audioSynth.getMixerSettings());
  const [playback, setPlayback] = useState<AnthemPlaybackState>(() =>
    audioSynth.getAnthemPlaybackState()
  );
  const [browserOpen, setBrowserOpen] = useState(false);
  const [clubSearch, setClubSearch] = useState('');
  const [configOpen, setConfigOpen] = useState(false);
  const [eqTick, setEqTick] = useState(0);

  useEffect(() => audioSynth.subscribeMixer(setMixer), []);
  useEffect(() => audioSynth.subscribeAnthemPlayback(setPlayback), []);

  useEffect(() => {
    if (defaultAcousticPreset && mixer.stadiumAcousticPreset !== defaultAcousticPreset) {
      // Only apply acoustic preset when panel mounts for a specific room (e.g. tunnel)
      audioSynth.setMixerSettings({ stadiumAcousticPreset: defaultAcousticPreset });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultAcousticPreset]);

  const isPlaying = playback.status === 'playing';
  const isLoading = playback.status === 'loading';
  const isPaused = playback.status === 'paused';

  // Animate equalizer bars synced loosely to the anthem BPM while playing
  useEffect(() => {
    if (!isPlaying && !isLoading) return;
    const ms = Math.max(90, Math.min(180, Math.round(60000 / Math.max(80, playback.bpm) / 4)));
    const id = window.setInterval(() => {
      setEqTick((t) => (t + 1) % 10000);
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, isLoading, playback.bpm]);

  const homeAnthem = useMemo(() => getClubAnthem(homeClub), [homeClub]);
  const awayAnthem = useMemo(() => (awayClub ? getClubAnthem(awayClub) : null), [awayClub]);
  const stateAnthem = useMemo(() => getStateAnthem(homeClub.state), [homeClub.state]);
  const nationalAnthem = BRAZIL_NATIONAL_ANTHEMS[0];

  const activeClub = useMemo(() => {
    if (playback.clubId) {
      if (playback.clubId === homeClub.id) return homeClub;
      if (awayClub && playback.clubId === awayClub.id) return awayClub;
      const found = CLUBS.find((c) => c.id === playback.clubId);
      if (found) return found;
    }
    return homeClub;
  }, [playback.clubId, homeClub, awayClub]);

  const activeClubAnthem = useMemo(() => getClubAnthem(activeClub), [activeClub]);

  const playableVariants = useMemo<AnthemVariant[]>(() => {
    return (activeClubAnthem.variants ?? []).filter((v) => v.audioKey && !v.aiMode);
  }, [activeClubAnthem]);

  const brazilianClubs = useMemo(() => {
    const query = clubSearch.trim().toLowerCase();
    return CLUBS.filter((c) => {
      if (c.isNationalTeam) return false;
      const isBr = !c.countryCode || c.countryCode === 'BRA';
      if (!isBr) return false;
      if (!query) return true;
      return (
        c.name.toLowerCase().includes(query) ||
        c.shortName.toLowerCase().includes(query) ||
        c.state.toLowerCase().includes(query) ||
        c.city.toLowerCase().includes(query)
      );
    }).slice(0, 28);
  }, [clubSearch]);

  const dispatchPlayAnthem = async (
    anthem: ClubAnthem,
    side: 'home' | 'away',
    club?: Club
  ) => {
    if (!mixer.anthemsEnabled) {
      audioSynth.setMixerSettings({ anthemsEnabled: true });
    }
    if (onPlayAnthem) {
      await onPlayAnthem(anthem, side, club);
      return;
    }
    await audioSynth.playRealAnthem({
      audioKey: anthem.audioKey ?? anthem.id,
      query: anthem.title,
      melodyHz: anthem.melodyHz,
      bpm: anthem.bpm,
      fallbackNational: anthem.category === 'nacional',
      preferSynth: anthem.preferSynth,
      meta: {
        title: anthem.title,
        subtitle: anthem.subtitle || anthem.chantName || (club?.name ?? ''),
        clubId: anthem.category === 'clube' ? (club?.id ?? null) : null,
        lyrics: anthem.lyrics,
      },
    });
  };

  const handlePlayVariant = async (variantItem: AnthemVariant) => {
    if (!variantItem.audioKey) return;
    if (!mixer.anthemsEnabled) {
      audioSynth.setMixerSettings({ anthemsEnabled: true });
    }
    const variantAnthem: ClubAnthem = {
      ...activeClubAnthem,
      id: `${activeClubAnthem.id}_${variantItem.id}`,
      title: `${activeClub.shortName} · ${variantItem.label}`,
      subtitle: variantItem.description,
      audioKey: variantItem.audioKey,
      preferSynth: false,
    };
    const side: 'home' | 'away' =
      awayClub && activeClub.id === awayClub.id ? 'away' : 'home';
    await dispatchPlayAnthem(variantAnthem, side, activeClub);
  };

  const handlePrimaryPlayPause = () => {
    if (isPlaying) {
      audioSynth.pauseAnthem();
    } else if (isPaused) {
      audioSynth.resumeAnthem();
    } else {
      void dispatchPlayAnthem(homeAnthem, 'home', homeClub);
    }
  };

  const currentLyrics = playback.lyrics.length > 0 ? playback.lyrics : homeAnthem.lyrics;
  const activeLyricIndex = useMemo(() => {
    if (currentLyrics.length === 0) return -1;
    if (!isPlaying && !isPaused) return 0;
    const progress =
      playback.durationSec > 0 ? playback.currentTimeSec / playback.durationSec : 0;
    return Math.min(currentLyrics.length - 1, Math.floor(progress * currentLyrics.length));
  }, [currentLyrics.length, isPlaying, isPaused, playback.currentTimeSec, playback.durationSec]);

  const accentPrimary = activeClub.colors.primary || '#10b981';
  const accentSecondary = activeClub.colors.secondary || '#f59e0b';
  const progressPct =
    playback.durationSec > 0
      ? Math.max(0, Math.min(100, (playback.currentTimeSec / playback.durationSec) * 100))
      : 0;

  const isFloating = variant === 'floating';

  return (
    <div
      className={`rounded-xl bg-[#070f0c] border border-white/15 shadow-2xl overflow-hidden text-slate-100 flex flex-col ${
        isFloating ? 'w-[384px] max-w-[94vw] max-h-[82vh]' : 'flex-1 min-h-0'
      }`}
    >
      {/* Dynamic Club Color Top Bar */}
      <div
        className="h-1 w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, ${accentPrimary} 0%, ${accentSecondary} 55%, #10b981 100%)`,
        }}
      />

      {/* Console Header */}
      <div className="px-3.5 py-2.5 bg-[#0b1612] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
            <Radio className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-white truncate">
              Áudio Imersivo · Hinos Oficiais
            </div>
            <div className="text-[10px] text-emerald-300 truncate">{contextLabel}</div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => audioSynth.setMixerSettings({ anthemsEnabled: !mixer.anthemsEnabled })}
            className={`p-1.5 rounded-md border text-[10px] font-bold cursor-pointer transition-colors ${
              mixer.anthemsEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
            title={mixer.anthemsEnabled ? 'Silenciar Hinos' : 'Ativar Hinos'}
          >
            {mixer.anthemsEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => audioSynth.applyNightQuietMode()}
            className="p-1.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 cursor-pointer"
            title="Modo Silencioso (Noite)"
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer"
              title="Minimizar painel de áudio"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Console Body */}
      <div className="p-3.5 space-y-3 overflow-y-auto flex-1 min-h-0">
        {/* Now Playing Deck + Live Spectrum Visualizer */}
        <div className="rounded-lg bg-[#050b09] border border-white/10 p-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <ClubCrest club={activeClub} size={34} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {isLoading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Carregando Áudio Oficial...
                  </>
                ) : isPlaying ? (
                  <>
                    <Waves className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-300">
                      {playback.source === 'real' ? 'Gravação Oficial ao Vivo' : 'Arranjo Instrumental 3D'}
                    </span>
                  </>
                ) : isPaused ? (
                  <span className="text-amber-300">Pausado · Pronto para retomar</span>
                ) : (
                  <span className="text-slate-400">Pronto para Entrada em Campo</span>
                )}
              </div>
              <div className="text-xs font-extrabold text-white truncate mt-0.5">
                {playback.title || homeAnthem.title}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {playback.subtitle || homeAnthem.chantName || `${homeClub.name} · ${homeClub.stadium}`}
              </div>
            </div>
          </div>

          {/* Animated Spectrum Visualizer */}
          <div className="flex items-end justify-between gap-[3px] h-9 px-1 pt-1 bg-[#08120e] rounded-md border border-white/5 overflow-hidden">
            {Array.from({ length: SPECTRUM_BAR_COUNT }).map((_, i) => {
              const centerWeight = 1 - Math.abs(i - SPECTRUM_BAR_COUNT / 2) / (SPECTRUM_BAR_COUNT / 2);
              const wave = isPlaying
                ? 0.25 +
                  0.72 *
                    Math.abs(
                      Math.sin((eqTick * 0.55 + i * 0.72)) *
                        (0.65 + 0.35 * Math.cos(eqTick * 0.28 + i * 0.35))
                    ) *
                    (0.6 + 0.4 * centerWeight)
                : isLoading
                ? 0.22 + 0.26 * Math.abs(Math.sin(eqTick * 0.4 + i * 0.5))
                : 0.12 + 0.08 * centerWeight;
              const pct = Math.max(10, Math.min(96, Math.round(wave * 100)));
              return (
                <div
                  key={i}
                  className="flex-1 rounded-t-sm transition-all duration-150"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: isPlaying
                      ? i % 3 === 0
                        ? accentSecondary
                        : i % 2 === 0
                        ? '#10b981'
                        : accentPrimary
                      : isLoading
                      ? '#38bdf8'
                      : '#1e293b',
                  }}
                />
              );
            })}
          </div>

          {/* Interactive Progress Scrubber & Transport */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-[10px] text-slate-400 w-8">
                {formatTime(playback.currentTimeSec)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, playback.durationSec || 30)}
                step={0.25}
                value={playback.currentTimeSec}
                disabled={playback.source !== 'real' || playback.durationSec <= 0}
                onChange={(e) => audioSynth.seekAnthem(Number(e.target.value))}
                className="flex-1 h-1.5 accent-emerald-400 cursor-pointer disabled:opacity-50"
                style={{
                  background: `linear-gradient(90deg, #10b981 ${progressPct}%, #1f2937 ${progressPct}%)`,
                }}
              />
              <span className="font-mono-tabular text-[10px] text-slate-400 w-8 text-right">
                {formatTime(playback.durationSec)}
              </span>
            </div>

            {playback.error && (
              <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded px-2 py-1">
                {playback.error}
              </div>
            )}

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrimaryPlayPause}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer transition-colors"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      Pausar
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {isPaused ? 'Retomar' : 'Tocar Hino'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => audioSynth.replayAnthem()}
                  className="p-1.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer"
                  title="Reiniciar hino"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => audioSynth.stopAnthem()}
                  className="p-1.5 rounded-md bg-white/8 hover:bg-rose-500/25 border border-white/10 hover:border-rose-400/40 text-slate-200 hover:text-rose-200 cursor-pointer"
                  title="Parar reprodução"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>

              <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                {playback.bpm} BPM
              </span>
            </div>
          </div>

          {/* Synchronized Lyrics Strip */}
          {currentLyrics.length > 0 && (
            <div className="pt-2 border-t border-white/8 space-y-0.5 max-h-16 overflow-y-auto">
              {currentLyrics.slice(0, 3).map((line, idx) => (
                <p
                  key={idx}
                  className={`text-[11px] leading-snug italic transition-colors ${
                    idx === activeLyricIndex && (isPlaying || isPaused)
                      ? 'text-emerald-300 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  &ldquo;{line}&rdquo;
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Disabled Notice */}
        {!mixer.anthemsEnabled && (
          <div className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-2.5 py-1.5">
            Hinos silenciados. Clique em qualquer hino abaixo ou no ícone de volume para reativar.
          </div>
        )}

        {/* Quick-Select Official Anthems */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void dispatchPlayAnthem(homeAnthem, 'home', homeClub)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors min-w-0 ${
              playback.audioKey === (homeAnthem.audioKey ?? homeAnthem.id) && isPlaying
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-[#0e1c16] hover:bg-[#142a21] border-emerald-500/30 text-emerald-300'
            }`}
          >
            <Music className="w-3 h-3 shrink-0" />
            <span className="truncate">Hino {homeClub.shortName}</span>
          </button>

          {awayClub && awayAnthem ? (
            <button
              type="button"
              onClick={() => void dispatchPlayAnthem(awayAnthem, 'away', awayClub)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors min-w-0 ${
                playback.audioKey === (awayAnthem.audioKey ?? awayAnthem.id) && isPlaying
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-[#0e1820] hover:bg-[#132533] border-sky-400/30 text-sky-300'
              }`}
            >
              <Music className="w-3 h-3 shrink-0" />
              <span className="truncate">Hino {awayClub.shortName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void dispatchPlayAnthem(stateAnthem, 'home', homeClub)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0e1820] hover:bg-[#132533] border border-sky-400/30 text-sky-300 text-[11px] font-bold cursor-pointer transition-colors min-w-0"
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">Hino {homeClub.state}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void dispatchPlayAnthem(nationalAnthem, 'home', homeClub)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors min-w-0 ${
              playback.audioKey === (nationalAnthem.audioKey ?? nationalAnthem.id) && isPlaying
                ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                : 'bg-[#1a160a] hover:bg-[#27200f] border-amber-400/30 text-amber-300'
            }`}
          >
            <Flag className="w-3 h-3 shrink-0" />
            <span className="truncate">Hino Nacional</span>
          </button>

          {awayClub ? (
            <button
              type="button"
              onClick={() => void dispatchPlayAnthem(stateAnthem, 'home', homeClub)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111920] hover:bg-[#182631] border border-white/15 text-slate-200 text-[11px] font-bold cursor-pointer transition-colors min-w-0"
            >
              <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
              <span className="truncate">Hino {homeClub.state}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setBrowserOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold cursor-pointer transition-colors min-w-0"
            >
              <ListMusic className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">Clubes BR</span>
            </button>
          )}
        </div>

        {/* Official Anthem Variants for Active Club */}
        {playableVariants.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Versões de {activeClub.shortName}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {playableVariants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => void handlePlayVariant(v)}
                  className="px-2 py-1 rounded bg-white/8 hover:bg-emerald-500/20 border border-white/12 hover:border-emerald-400/40 text-[10px] font-semibold text-slate-200 cursor-pointer transition-colors"
                  title={v.description}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stadium Acoustic Preset Selector */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1">
              <Headphones className="w-3 h-3 text-sky-400" />
              Acústica do Estádio
            </span>
            <span className="text-[10px] text-slate-500">
              {ACOUSTIC_PRESETS.find((p) => p.id === mixer.stadiumAcousticPreset)?.hint}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {ACOUSTIC_PRESETS.map((preset) => {
              const active = mixer.stadiumAcousticPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    audioSynth.setMixerSettings({ stadiumAcousticPreset: preset.id })
                  }
                  className={`px-1.5 py-1.5 rounded-md border text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0c161a] hover:bg-[#132229] border-white/10 text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Volume Sliders */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-emerald-300 font-semibold w-14 shrink-0">Hinos</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!mixer.anthemsEnabled}
              value={mixer.anthemsEnabled ? mixer.anthemVolume : 0}
              onChange={(e) =>
                audioSynth.setMixerSettings({ anthemVolume: Number(e.target.value) })
              }
              className="flex-1 accent-emerald-400 cursor-pointer disabled:opacity-40"
            />
            <span className="font-mono-tabular text-slate-200 w-8 text-right">
              {!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01
                ? 'Off'
                : `${Math.round(mixer.anthemVolume * 100)}%`}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-sky-300 font-semibold w-14 shrink-0">Torcida</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={mixer.effectsVolume}
              onChange={(e) =>
                audioSynth.setMixerSettings({ effectsVolume: Number(e.target.value) })
              }
              className="flex-1 accent-sky-400 cursor-pointer"
            />
            <span className="font-mono-tabular text-slate-200 w-8 text-right">
              {mixer.effectsVolume <= 0.01 ? 'Mudo' : `${Math.round(mixer.effectsVolume * 100)}%`}
            </span>
          </div>
        </div>

        {/* Expandable Entry Automation Settings */}
        <div className="border-t border-white/10 pt-2">
          <button
            type="button"
            onClick={() => setConfigOpen((v) => !v)}
            className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            <span>Automação na Entrada em Campo</span>
            {configOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {configOpen && (
            <div className="mt-2 space-y-2 rounded-lg bg-[#050b09] border border-white/10 p-2.5">
              <label className="flex items-center justify-between gap-2 text-[11px] text-slate-200 cursor-pointer">
                <span>Tocar automaticamente ao entrar no gramado</span>
                <input
                  type="checkbox"
                  checked={mixer.autoPlayAnthemOnIntro}
                  onChange={(e) =>
                    audioSynth.setMixerSettings({ autoPlayAnthemOnIntro: e.target.checked })
                  }
                  className="accent-emerald-500 cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">Hino padrão:</span>
                <select
                  value={mixer.introAnthemMode}
                  onChange={(e) =>
                    audioSynth.setMixerSettings({
                      introAnthemMode: e.target.value as IntroAnthemMode,
                    })
                  }
                  className="bg-[#0d1915] border border-white/15 rounded px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                >
                  {INTRO_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#0d1915]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Quick Brazilian Clubs Browser */}
        <div className="border-t border-white/10 pt-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setBrowserOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Hinos de Outros Clubes BR</span>
              {browserOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {onOpenFullCatalog && (
              <button
                type="button"
                onClick={onOpenFullCatalog}
                className="text-[10px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
              >
                Catálogo Completo
              </button>
            )}
          </div>

          {browserOpen && (
            <div className="mt-2 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={clubSearch}
                  onChange={(e) => setClubSearch(e.target.value)}
                  placeholder="Buscar clube (ex: Flamengo, Grêmio, Bahia...)"
                  className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#050b09] border border-white/15 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                {brazilianClubs.map((club) => {
                  const anthem = getClubAnthem(club);
                  const active =
                    playback.clubId === club.id && (isPlaying || isLoading);
                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => void dispatchPlayAnthem(anthem, 'home', club)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400/60'
                          : 'bg-[#050b09] hover:bg-[#0e1c16] border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubCrest club={club} size={20} />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-white truncate">
                            {club.name}
                          </div>
                          <div className="text-[9px] text-slate-400 truncate">
                            {club.state} · {anthem.title}
                          </div>
                        </div>
                      </div>
                      <Play
                        className={`w-3 h-3 shrink-0 ${
                          active ? 'text-emerald-300 fill-current' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
                {brazilianClubs.length === 0 && (
                  <div className="text-[11px] text-slate-500 text-center py-2">
                    Nenhum clube encontrado.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

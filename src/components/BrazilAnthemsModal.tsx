import React, { useEffect, useMemo, useState } from 'react';
import { Music, Pencil, Play, Square, Search, X, Flag, MapPin, Shield, Mic, Disc3, Loader2, Flame, Volume2, VolumeX, Moon } from 'lucide-react';
import {
  ALL_COUNTRY_OPTIONS,
  CLUBS,
  getTeamCountryKey,
  saveClubCustomAnthem,
} from '../data/brazilianFootball';
import {
  AnthemVariant,
  BRAZIL_NATIONAL_ANTHEMS,
  BRAZIL_STATE_ANTHEMS,
  ClubAnthem,
  ClubTorcidaSong,
  WORLD_NATIONAL_ANTHEMS,
  buildDefaultCustomClubAnthem,
  getClubAnthem,
  getClubTorcidaPlaylist,
} from '../data/clubCulture';
import { audioSynth, AudioMixerSettings } from '../engine/audioSynth';
import { Club, ContinentId, CustomClubAnthem } from '../types/football';
import { ClubCrest } from './ClubCrest';
import { CustomClubAnthemEditor } from './CustomClubAnthemEditor';

type AnthemModalTab = 'nacional' | 'estadual' | 'clube' | 'torcida';
const CONTINENT_FILTERS: ('Todos' | ContinentId)[] = [
  'Todos',
  'América do Sul',
  'Europa',
  'América do Norte',
  'África',
  'Ásia',
  'Oceania',
];

interface BrazilAnthemsModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: AnthemModalTab;
  featuredClubs?: Club[];
  onPlayAnthem?: (anthem: ClubAnthem) => Promise<'real' | 'synth' | 'muted'> | void;
  onPlayTorcidaSong?: (song: ClubTorcidaSong, club: Club) => Promise<'real' | 'synth' | 'muted'> | void;
}

interface AnthemEntry {
  key: string;
  anthem: ClubAnthem;
  stateCode?: string;
  club?: Club;
}

interface TorcidaEntry {
  key: string;
  club: Club;
  torcidaName: string;
  songs: ClubTorcidaSong[];
  hasRealAudio: boolean;
  isFeatured: boolean;
}

export const BrazilAnthemsModal: React.FC<BrazilAnthemsModalProps> = ({
  open,
  onClose,
  defaultTab = 'nacional',
  featuredClubs,
  onPlayAnthem,
  onPlayTorcidaSong,
}) => {
  const [tab, setTab] = useState<AnthemModalTab>(defaultTab);
  const [continentFilter, setContinentFilter] = useState<'Todos' | ContinentId>('Todos');
  const [countryFilter, setCountryFilter] = useState<string>('Todos');
  const [customClubsOnly, setCustomClubsOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [loadingVariantKey, setLoadingVariantKey] = useState<string | null>(null);
  const [playSource, setPlaySource] = useState<'real' | 'synth' | 'ai' | 'custom' | null>(null);
  const [aiGeneratedVerse, setAiGeneratedVerse] = useState<{ entryKey: string; text: string } | null>(null);
  const [variantError, setVariantError] = useState<string | null>(null);
  const [mixer, setMixer] = useState<AudioMixerSettings>(() => audioSynth.getMixerSettings());
  const [anthemRevision, setAnthemRevision] = useState(0);
  const [editingAnthemClub, setEditingAnthemClub] = useState<Club | null>(null);
  const [editingAnthemDraft, setEditingAnthemDraft] = useState<CustomClubAnthem | null>(null);

  useEffect(() => audioSynth.subscribeMixer(setMixer), []);

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
    }
  }, [open, defaultTab]);

  const featuredIds = useMemo(
    () => new Set((featuredClubs ?? []).map((c) => c.id)),
    [featuredClubs]
  );

  const nationalEntries = useMemo<AnthemEntry[]>(
    () =>
      [...BRAZIL_NATIONAL_ANTHEMS, ...WORLD_NATIONAL_ANTHEMS].map((anthem, idx) => ({
        key: anthem.id ?? `nat-${idx}`,
        anthem,
        stateCode: anthem.id?.startsWith('nat_') ? anthem.id.slice(4).toUpperCase() : 'BR',
      })),
    []
  );

  const stateEntries = useMemo<AnthemEntry[]>(
    () =>
      Object.entries(BRAZIL_STATE_ANTHEMS).map(([uf, anthem]) => ({
        key: `state-${uf}`,
        anthem,
        stateCode: uf,
      })),
    []
  );

  const clubEntries = useMemo<AnthemEntry[]>(() => {
    void open;
    void anthemRevision;
    return CLUBS.map((club) => ({
      key: `club-${club.id}`,
      anthem: getClubAnthem(club),
      club,
      stateCode: club.countryCode && club.countryCode !== 'BRA' ? club.countryCode : club.state,
    }));
  }, [open, anthemRevision]);

  const hasCustomClubs = useMemo(
    () => clubEntries.some((item) => item.club && (item.club.isCustomClub || item.club.id.startsWith('custom_club_'))),
    [clubEntries]
  );

  const torcidaEntries = useMemo<TorcidaEntry[]>(() => {
    void open;
    void anthemRevision;
    const list = CLUBS.map((club) => {
      const playlist = getClubTorcidaPlaylist(club);
      const hasRealAudio = playlist.songs.some((s) => Boolean(s.audioKey));
      return {
        key: `torcida-${club.id}`,
        club,
        torcidaName: playlist.torcidaName,
        songs: playlist.songs,
        hasRealAudio,
        isFeatured: featuredIds.has(club.id),
      };
    });
    return list.sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if (a.hasRealAudio !== b.hasRealAudio) return a.hasRealAudio ? -1 : 1;
      return b.club.rating.ovr - a.club.rating.ovr;
    });
  }, [featuredIds, open, anthemRevision]);

  const activeEntries = useMemo(() => {
    if (tab === 'torcida') return [];
    let pool =
      tab === 'nacional' ? nationalEntries : tab === 'estadual' ? stateEntries : clubEntries;
    if (tab === 'clube' && customClubsOnly) {
      pool = pool.filter(
        (item) => item.club && (item.club.isCustomClub || item.club.id.startsWith('custom_club_'))
      );
    }
    if (tab === 'clube' && continentFilter !== 'Todos') {
      pool = pool.filter((item) => (item.club?.continent ?? 'América do Sul') === continentFilter);
    }
    if (tab === 'clube' && countryFilter !== 'Todos') {
      pool = pool.filter((item) => item.club && getTeamCountryKey(item.club) === countryFilter);
    }
    const q = search.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter((item) => {
      const hay = [
        item.anthem.title,
        item.anthem.subtitle ?? '',
        item.anthem.chantName,
        item.stateCode ?? '',
        item.club?.name ?? '',
        item.club?.city ?? '',
        item.club?.countryName ?? '',
        item.club?.leagueName ?? '',
        ...(item.anthem.variants?.map((v) => `${v.label} ${v.description ?? ''}`) ?? []),
        ...item.anthem.lyrics,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tab, customClubsOnly, continentFilter, countryFilter, search, nationalEntries, stateEntries, clubEntries]);

  const activeTorcidas = useMemo(() => {
    if (tab !== 'torcida') return [];
    let list = torcidaEntries;
    if (continentFilter !== 'Todos') {
      list = list.filter((item) => (item.club.continent ?? 'América do Sul') === continentFilter);
    }
    if (countryFilter !== 'Todos') {
      list = list.filter((item) => getTeamCountryKey(item.club) === countryFilter);
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const hay = [
        item.club.name,
        item.club.shortName,
        item.club.city,
        item.club.state,
        item.club.countryName ?? '',
        item.club.stadium,
        item.torcidaName,
        ...item.songs.map((s) => `${s.title} ${s.lyrics}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tab, continentFilter, countryFilter, search, torcidaEntries]);

  if (!open) return null;

  const stopAll = () => {
    audioSynth.stopAnthem();
    setPlayingKey(null);
    setPlaySource(null);
  };

  const handleTogglePlay = async (entry: AnthemEntry) => {
    setVariantError(null);
    if (playingKey === entry.key) {
      stopAll();
      return;
    }

    if (!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01) {
      setVariantError('Os hinos estão desligados ou no volume mudo. Ative ou aumente o volume na barra acima para ouvir.');
      return;
    }

    setPlayingKey(entry.key);
    setPlaySource(null);
    setAiGeneratedVerse(null);

    const res = onPlayAnthem
      ? await onPlayAnthem(entry.anthem)
      : await audioSynth.playRealAnthem({
          audioKey: entry.anthem.audioKey ?? entry.anthem.id,
          query: entry.anthem.title,
          melodyHz: entry.anthem.melodyHz,
          bpm: entry.anthem.bpm,
          fallbackNational: entry.anthem.category === 'nacional',
          preferSynth: entry.anthem.preferSynth,
        });

    if (res === 'real') {
      setPlaySource('real');
    } else if (res === 'synth') {
      setPlaySource(entry.anthem.isCustomAnthem ? 'custom' : 'synth');
    } else if (res === undefined) {
      setPlaySource('real');
    } else {
      setPlayingKey(null);
    }
  };

  const handleToggleTorcidaSong = async (club: Club, song: ClubTorcidaSong) => {
    const sKey = `torcida:${club.id}:${song.id}`;
    setVariantError(null);

    if (playingKey === sKey) {
      stopAll();
      return;
    }

    if (!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01) {
      setVariantError('Os cantos/hinos estão desligados ou no volume mudo. Ative ou aumente o volume na barra acima para ouvir.');
      return;
    }

    setPlayingKey(sKey);
    setPlaySource(null);
    setAiGeneratedVerse(null);

    const res = onPlayTorcidaSong
      ? await onPlayTorcidaSong(song, club)
      : await audioSynth.playTorcidaSong({
          audioKey: song.audioKey,
          title: song.title,
          bpm: song.bpm,
          drumStyle: song.drumStyle,
          durationSec: 9.0,
        });

    if (res === 'real' || res === undefined) {
      setPlaySource('real');
    } else if (res === 'synth') {
      setPlaySource('synth');
    } else {
      setPlayingKey(null);
    }
  };

  const handleToggleVariant = async (entry: AnthemEntry, variant: AnthemVariant) => {
    const vKey = `${entry.key}:${variant.id}`;
    setVariantError(null);

    if (playingKey === vKey) {
      stopAll();
      return;
    }

    if (!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01) {
      setVariantError('Os hinos estão desligados ou no volume mudo. Ative ou aumente o volume na barra acima para ouvir.');
      return;
    }

    if (variant.aiMode) {
      setLoadingVariantKey(vKey);
      try {
        const resp = await fetch('/api/media/anthem-narrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clubName: entry.club?.name ?? entry.anthem.title,
            anthemTitle: entry.anthem.title,
            lyrics: entry.anthem.lyrics,
            mode: variant.aiMode,
          }),
        });
        const data = (await resp.json()) as {
          text?: string;
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || 'Falha ao gerar versão em narração/rap.');
        }

        const played = await audioSynth.playAnthemNarrationWav({
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          mode: variant.aiMode,
          bpm: variant.aiMode === 'rap' ? 94 : entry.anthem.bpm,
        });

        if (played) {
          setPlayingKey(vKey);
          setPlaySource('ai');
          if (data.text) {
            setAiGeneratedVerse({ entryKey: entry.key, text: data.text });
          }
        }
      } catch (err: unknown) {
        if (entry.anthem.isCustomAnthem) {
          const text = entry.anthem.lyrics.join('. ');
          audioSynth.speakPtBr(text, true, true);
          setPlayingKey(vKey);
          setPlaySource('custom');
          setAiGeneratedVerse({ entryKey: entry.key, text });
        } else {
          const msg = err instanceof Error ? err.message : 'Erro ao gerar versão IA do hino.';
          setVariantError(msg);
        }
      } finally {
        setLoadingVariantKey(null);
      }
      return;
    }

    if (variant.audioKey) {
      setPlayingKey(vKey);
      setPlaySource(null);
      setAiGeneratedVerse(null);

      const variantAnthem: ClubAnthem = {
        ...entry.anthem,
        id: variant.audioKey,
        audioKey: variant.audioKey,
        title: `${entry.club?.name ?? entry.anthem.title} — ${variant.label}`,
      };

      const res = onPlayAnthem
        ? await onPlayAnthem(variantAnthem)
        : await audioSynth.playRealAnthem({
            audioKey: variant.audioKey,
            query: variant.description || variant.label,
            melodyHz: entry.anthem.melodyHz,
            bpm: entry.anthem.bpm,
            fallbackNational: false,
          });

      if (res === 'real' || res === undefined) {
        setPlaySource('real');
      } else if (res === 'synth') {
        setPlaySource('synth');
      } else {
        setPlayingKey(null);
      }
    }
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#08100d] border border-white/15 shadow-2xl overflow-hidden text-slate-100 animate-modal-panel">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0b1612]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-400">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-xl text-white tracking-wide">
                Hinos &amp; Torcidas do Futebol Mundial
              </h2>
              <p className="text-xs text-slate-400">
                {nationalEntries.length} Seleções do Mundo · {stateEntries.length} Estados BR · {clubEntries.length} Clubes Licenciados · Torcidas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {playingKey && (
              <button
                onClick={stopAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-xs font-bold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Parar Áudio
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
              aria-label="Fechar biblioteca de hinos"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs & Search */}
        <div className="flex flex-col gap-2.5 px-5 py-3 border-b border-white/10 bg-[#070d0b]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setTab('nacional')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'nacional'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                Seleções ({nationalEntries.length})
              </button>
              <button
                onClick={() => setTab('clube')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'clube'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                Clubes do Mundo ({clubEntries.length})
              </button>
              <button
                onClick={() => setTab('estadual')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'estadual'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                Estados BR ({stateEntries.length})
              </button>
              <button
                onClick={() => setTab('torcida')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'torcida'
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                Torcidas
              </button>
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === 'torcida'
                    ? 'Buscar torcida, clube ou país...'
                    : 'Buscar hino, país, seleção ou clube...'
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0d1612] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {(tab === 'clube' || tab === 'torcida') && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {tab === 'clube' && hasCustomClubs && (
                  <button
                    type="button"
                    onClick={() => setCustomClubsOnly((v) => !v)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0 border ${
                      customClubsOnly
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-amber-400/10 text-amber-300 border-amber-400/35 hover:bg-amber-400/20'
                    }`}
                  >
                    Meus Clubes Criados
                  </button>
                )}
                {CONTINENT_FILTERS.map((cont) => (
                  <button
                    key={cont}
                    type="button"
                    onClick={() => {
                      setContinentFilter(cont);
                      setCountryFilter('Todos');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      continentFilter === cont
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {cont}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filtrar hinos por país"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-2.5 py-1 rounded-md bg-[#0d1612] border border-white/15 text-[11px] font-semibold text-emerald-300"
              >
                <option value="Todos">País / Seleção: Todos</option>
                {ALL_COUNTRY_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label} ({opt.count})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Compact Anthem Volume & On/Off Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => audioSynth.setMixerSettings({ anthemsEnabled: !mixer.anthemsEnabled })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                  mixer.anthemsEnabled
                    ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                }`}
              >
                {mixer.anthemsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {mixer.anthemsEnabled ? 'Hinos Ligados' : 'Hinos Desligados'}
              </button>

              <button
                type="button"
                onClick={() => audioSynth.applyNightQuietMode()}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-200 text-[11px] font-bold cursor-pointer"
                title="Silencia hinos e reduz narração e efeitos"
              >
                <Moon className="w-3.5 h-3.5" />
                Modo Silencioso
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-1 max-w-xs min-w-[180px]">
              <span className="text-[11px] text-slate-400 font-semibold whitespace-nowrap">
                Vol. Hinos
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={!mixer.anthemsEnabled}
                value={mixer.anthemsEnabled ? mixer.anthemVolume : 0}
                onChange={(e) => audioSynth.setMixerSettings({ anthemVolume: Number(e.target.value) })}
                className="flex-1 accent-emerald-400 disabled:opacity-40 cursor-pointer"
              />
              <span className="text-[11px] font-mono-tabular font-bold text-white w-9 text-right">
                {!mixer.anthemsEnabled || mixer.anthemVolume <= 0.01
                  ? 'Off'
                  : `${Math.round(mixer.anthemVolume * 100)}%`}
              </span>
            </div>
          </div>
        </div>

        {variantError && (
          <div className="mx-5 mt-3 rounded-lg bg-rose-950/80 border border-rose-500/40 px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-rose-100">
            <span>{variantError}</span>
            <button
              type="button"
              onClick={() => setVariantError(null)}
              className="text-rose-300 hover:text-white font-bold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {tab === 'torcida' ? (
            activeTorcidas.length === 0 ? (
              <div className="col-span-full py-10 text-center text-sm text-slate-400">
                Nenhuma torcida ou canção encontrada para &ldquo;{search}&rdquo;.
              </div>
            ) : (
              activeTorcidas.map((entry) => {
                const isCardPlaying = Boolean(
                  playingKey && playingKey.startsWith(`torcida:${entry.club.id}:`)
                );

                return (
                  <div
                    key={entry.key}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between transition-colors ${
                      isCardPlaying
                        ? 'bg-orange-950/45 border-orange-400/60'
                        : entry.isFeatured
                        ? 'bg-[#0f1c17] border-emerald-500/35'
                        : 'bg-[#0d1713] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ClubCrest club={entry.club} size={32} />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white leading-tight truncate">
                              {entry.torcidaName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {entry.club.name} · {entry.club.state}
                              {entry.isFeatured ? ' · Em Campo' : ''}
                            </div>
                          </div>
                        </div>

                        {entry.hasRealAudio && (
                          <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/35 text-[10px] font-bold text-orange-300 shrink-0">
                            Áudio Real
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        {entry.songs.map((song) => {
                          const sKey = `torcida:${entry.club.id}:${song.id}`;
                          const isSongPlaying = playingKey === sKey;
                          return (
                            <div
                              key={song.id}
                              className={`rounded-lg border p-2.5 transition-colors ${
                                isSongPlaying
                                  ? 'bg-orange-500/15 border-orange-400/60'
                                  : 'bg-black/25 border-white/8'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {song.audioKey ? (
                                    <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                  ) : (
                                    <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  )}
                                  <span className="text-xs font-bold text-white truncate">
                                    {song.title}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleToggleTorcidaSong(entry.club, song)}
                                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                                    isSongPlaying
                                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                                      : song.audioKey
                                      ? 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                  }`}
                                >
                                  {isSongPlaying ? (
                                    <>
                                      <Square className="w-3 h-3 fill-current" />
                                      Parar
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3 h-3 fill-current" />
                                      Tocar
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="text-[11px] italic text-slate-300 leading-snug">
                                &ldquo;{song.lyrics}&rdquo;
                              </p>
                              <div className="mt-1 text-[10px] text-slate-400">
                                {song.audioKey ? 'Coro de Arquibancada' : 'Bateria de Estádio'} · {song.bpm} BPM
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : activeEntries.length === 0 ? (
            <div className="col-span-full py-10 text-center text-sm text-slate-400">
              Nenhum hino encontrado para &ldquo;{search}&rdquo;.
            </div>
          ) : (
            activeEntries.map((entry) => {
              const isMainPlaying = playingKey === entry.key;
              const isAnyVariantPlaying = Boolean(
                playingKey && playingKey.startsWith(`${entry.key}:`)
              );
              const isPlaying = isMainPlaying || isAnyVariantPlaying;

              return (
                <div
                  key={entry.key}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between transition-colors ${
                    isPlaying
                      ? 'bg-emerald-950/60 border-emerald-400/60'
                      : 'bg-[#0d1713] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {entry.club ? (
                          <ClubCrest club={entry.club} size={32} />
                        ) : (
                          <div className="w-8 h-8 rounded-md bg-amber-400/15 border border-amber-400/35 flex items-center justify-center font-display font-extrabold text-xs text-amber-300 shrink-0">
                            {entry.stateCode ?? 'BR'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white leading-tight truncate">
                            {entry.anthem.title}
                          </div>
                          <div className="text-[11px] text-emerald-300/90 truncate">
                            {entry.anthem.subtitle || entry.anthem.chantName}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.club && (entry.club.isCustomClub || entry.club.id.startsWith('custom_club_')) && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetClub = entry.club!;
                              setEditingAnthemClub(targetClub);
                              setEditingAnthemDraft(
                                targetClub.customAnthem ??
                                  buildDefaultCustomClubAnthem({
                                    name: targetClub.name,
                                    shortName: targetClub.shortName,
                                    city: targetClub.city,
                                    stadium: targetClub.stadium,
                                  })
                              );
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 cursor-pointer"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                            {entry.anthem.isCustomAnthem ? 'Editar Hino' : 'Criar Hino'}
                          </button>
                        )}
                        {entry.anthem.hasRealRecording && (
                          <span className="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/35 text-[10px] font-bold text-amber-300 shrink-0">
                            Oficial Real
                          </span>
                        )}
                        {entry.anthem.isCustomAnthem && (
                          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-[10px] font-bold text-sky-300 shrink-0">
                            Hino Criado
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-slate-300 italic bg-black/25 rounded-lg p-2.5 border border-white/5 mb-2.5">
                      {entry.anthem.lyrics.map((line, i) => (
                        <p key={i}>&ldquo;{line}&rdquo;</p>
                      ))}
                    </div>

                    {aiGeneratedVerse && aiGeneratedVerse.entryKey === entry.key && isAnyVariantPlaying && (
                      <div className="mb-2.5 rounded-lg bg-sky-950/60 border border-sky-400/30 p-2 text-[11px] text-sky-100 leading-snug">
                        {aiGeneratedVerse.text}
                      </div>
                    )}

                    {entry.anthem.variants && entry.anthem.variants.length > 0 && (
                      <div className="mb-3">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1.5">
                          Versões Especiais (Narração / Rap / Clássico)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {entry.anthem.variants.map((variant) => {
                            const vKey = `${entry.key}:${variant.id}`;
                            const vPlaying = playingKey === vKey;
                            const vLoading = loadingVariantKey === vKey;
                            const Icon = variant.kind === 'rap' ? Disc3 : variant.kind === 'narracao' ? Mic : Music;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                disabled={Boolean(loadingVariantKey)}
                                onClick={() => handleToggleVariant(entry, variant)}
                                title={variant.description}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap ${
                                  vPlaying
                                    ? 'bg-rose-500 text-white'
                                    : variant.kind === 'rap'
                                    ? 'bg-amber-400/15 hover:bg-amber-400/30 border border-amber-400/35 text-amber-200'
                                    : variant.kind === 'narracao'
                                    ? 'bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200'
                                    : 'bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200'
                                }`}
                              >
                                {vLoading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : vPlaying ? (
                                  <Square className="w-3 h-3 fill-current" />
                                ) : (
                                  <Icon className="w-3 h-3" />
                                )}
                                {variant.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 truncate">
                      {isPlaying
                        ? playSource === 'ai'
                          ? 'Tocando narração/rap em tempo real'
                          : playSource === 'custom'
                          ? 'Tocando hino criado do clube'
                          : playSource === 'real'
                          ? 'Tocando gravação oficial real'
                          : 'Áudio de Torcida (gravação indisponível)'
                        : entry.anthem.chantName}
                    </span>

                    <button
                      onClick={() => handleTogglePlay(entry)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                        isMainPlaying
                          ? 'bg-rose-500 hover:bg-rose-400 text-white'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {isMainPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Parar
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Tocar Oficial
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {editingAnthemClub && editingAnthemDraft && (
        <CustomClubAnthemEditor
          clubName={editingAnthemClub.name}
          shortName={editingAnthemClub.shortName}
          city={editingAnthemClub.city}
          stadium={editingAnthemClub.stadium}
          value={editingAnthemDraft}
          onChange={setEditingAnthemDraft}
          mode="modal"
          onSaveModal={(savedAnthem) => {
            saveClubCustomAnthem(editingAnthemClub.id, savedAnthem);
            setEditingAnthemClub(null);
            setEditingAnthemDraft(null);
            setAnthemRevision((r) => r + 1);
          }}
          onCloseModal={() => {
            setEditingAnthemClub(null);
            setEditingAnthemDraft(null);
          }}
        />
      )}
    </div>
  );
};


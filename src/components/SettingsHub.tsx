import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  FileText,
  Gamepad2,
  Globe,
  Monitor,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, useLanguage } from '../data/i18n';
import { DEFAULT_CONTROL_BINDINGS } from '../engine/FootballEngine3D';
import { audioSynth } from '../engine/audioSynth';
import {
  ControlBindings,
  ControlDeviceProfile,
  VirtualAnalogSettings,
} from '../types/football';
import { AudioMixerPanel } from './AudioMixerPanel';

const CONTROLS_STORAGE_KEY = 'fsm_br_controls_v1';
const ANALOG_STORAGE_KEY = 'fsm_br_analog_v1';
const VOICE_STORAGE_KEY = 'fsm_br_voice_v1';
const GRAPHICS_STORAGE_KEY = 'fsm_br_graphics_quality';

const DEFAULT_ANALOG: VirtualAnalogSettings = {
  enabled: true,
  size: 'md',
  opacity: 0.92,
};

type SettingsTab = 'language' | 'audio' | 'controls' | 'display' | 'patchnotes';
type GraphicsQuality = 'high' | 'balanced' | 'performance';

const CONTROL_ITEMS: { key: keyof ControlBindings; labelPt: string; labelEn: string; labelEs: string }[] = [
  { key: 'up', labelPt: 'Movimentar: Cima', labelEn: 'Move: Up', labelEs: 'Mover: Arriba' },
  { key: 'down', labelPt: 'Movimentar: Baixo', labelEn: 'Move: Down', labelEs: 'Mover: Abajo' },
  { key: 'left', labelPt: 'Movimentar: Esquerda', labelEn: 'Move: Left', labelEs: 'Mover: Izquierda' },
  { key: 'right', labelPt: 'Movimentar: Direita', labelEn: 'Move: Right', labelEs: 'Mover: Derecha' },
  { key: 'sprint', labelPt: 'Correr (Arrancada)', labelEn: 'Sprint', labelEs: 'Correr' },
  { key: 'pass', labelPt: 'Toque / Passe / Trocar', labelEn: 'Pass / Switch', labelEs: 'Pase / Cambiar' },
  { key: 'through', labelPt: 'Lançamento / Desarme', labelEn: 'Through Ball / Tackle', labelEs: 'Pase Largo / Quitar' },
  { key: 'shoot', labelPt: 'Chute ao Gol / Carrinho', labelEn: 'Shoot / Slide Tackle', labelEs: 'Remate / Entrada' },
  { key: 'shield', labelPt: 'Proteger a Bola (Segurar)', labelEn: 'Shield Ball (Hold)', labelEs: 'Proteger Balón (Mantener)' },
  { key: 'trap', labelPt: 'Dominar / Controle Orientado', labelEn: 'First-Touch Trap', labelEs: 'Control Orientado' },
  { key: 'skill', labelPt: 'Drible / Pedalada', labelEn: 'Skill Move', labelEs: 'Regate / Habilidad' },
  { key: 'bodyDuel', labelPt: 'Disputar Corpo a Corpo', labelEn: 'Body / Shoulder Duel', labelEs: 'Duelo Cuerpo a Cuerpo' },
];

function formatKeyCode(code?: string): string {
  if (!code) return '-';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return 'Shift L';
  if (code === 'ShiftRight') return 'Shift R';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

const DB_EXPORT_KEYS = [
  'fsm_br_squad_overrides_v1',
  'fsm_br_custom_player',
  'fsm_br_coach_profile_v1',
  'fsm_br_custom_stadiums',
] as const;

interface SettingsHubProps {
  onBack: () => void;
  activeCareerSlot?: 1 | 2 | 3;
  onSwitchCareerSlot?: (slot: 1 | 2 | 3) => void;
  deviceProfile?: ControlDeviceProfile;
  onChangeDeviceProfile?: (profile: ControlDeviceProfile) => void;
  onOpenPlayerCreator?: () => void;
  onResetLocalData?: () => void;
}

export const SettingsHub: React.FC<SettingsHubProps> = ({
  onBack,
  activeCareerSlot = 1,
  onSwitchCareerSlot,
  deviceProfile = 'desktop',
  onChangeDeviceProfile,
  onOpenPlayerCreator,
  onResetLocalData,
}) => {
  const { language, setLanguage, t, option } = useLanguage();
  const [tab, setTab] = useState<SettingsTab>('language');

  const [speechEnabled, setSpeechEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(VOICE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.speechEnabled === 'boolean') return parsed.speechEnabled;
      }
    } catch {
      // ignore
    }
    return true;
  });

  const [aiNarrationEnabled, setAiNarrationEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(VOICE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.aiNarrationEnabled === 'boolean') return parsed.aiNarrationEnabled;
      }
    } catch {
      // ignore
    }
    return true;
  });

  const [voiceRate, setVoiceRate] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(VOICE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.voiceRate === 'number') return parsed.voiceRate;
      }
    } catch {
      // ignore
    }
    return 1.05;
  });

  const [voiceUri, setVoiceUri] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(VOICE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.voiceUri === 'string') return parsed.voiceUri;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [controls, setControls] = useState<ControlBindings>(() => {
    try {
      const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONTROL_BINDINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { ...DEFAULT_CONTROL_BINDINGS };
  });

  const [listeningAction, setListeningAction] = useState<keyof ControlBindings | null>(null);

  const [analog, setAnalog] = useState<VirtualAnalogSettings>(() => {
    try {
      const raw = localStorage.getItem(ANALOG_STORAGE_KEY);
      if (raw) return { ...DEFAULT_ANALOG, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { ...DEFAULT_ANALOG };
  });

  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const raw = localStorage.getItem(GRAPHICS_STORAGE_KEY);
      if (raw === 'high' || raw === 'balanced' || raw === 'performance') return raw;
    } catch {
      // ignore
    }
    return 'high';
  });

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'ok' | 'err';
    message: string;
    canReload?: boolean;
  } | null>(null);
  const [dbNotice, setDbNotice] = useState<{
    type: 'ok' | 'err';
    message: string;
    canReload?: boolean;
  } | null>(null);

  // Sync voice settings to storage + audioSynth
  useEffect(() => {
    try {
      localStorage.setItem(
        VOICE_STORAGE_KEY,
        JSON.stringify({ speechEnabled, aiNarrationEnabled, voiceRate, voiceUri })
      );
    } catch {
      // ignore
    }
    audioSynth.setNarrationRate(voiceRate);
    audioSynth.setPreferredVoiceUri(voiceUri);
  }, [speechEnabled, aiNarrationEnabled, voiceRate, voiceUri]);

  useEffect(() => {
    try {
      localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(controls));
    } catch {
      // ignore
    }
  }, [controls]);

  useEffect(() => {
    try {
      localStorage.setItem(ANALOG_STORAGE_KEY, JSON.stringify(analog));
    } catch {
      // ignore
    }
  }, [analog]);

  useEffect(() => {
    try {
      localStorage.setItem(GRAPHICS_STORAGE_KEY, graphicsQuality);
    } catch {
      // ignore
    }
  }, [graphicsQuality]);

  useEffect(() => {
    const refresh = () => setAvailableVoices(audioSynth.getAvailablePtVoices());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
    }
  }, [language]);

  useEffect(() => {
    if (!listeningAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      const nextCode = e.code;
      setControls((prev) => {
        const updated: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS, ...prev };
        const oldCode = updated[listeningAction] ?? DEFAULT_CONTROL_BINDINGS[listeningAction] ?? '';
        (Object.keys(updated) as (keyof ControlBindings)[]).forEach((k) => {
          if (k !== listeningAction && updated[k] === nextCode && oldCode) {
            updated[k] = oldCode;
          }
        });
        updated[listeningAction] = nextCode;
        return updated;
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [listeningAction]);

  const handleTestVoice = () => {
    const samples: Record<string, string> = {
      pt: 'Mundial 26! Voz da narração calibrada em Português do Brasil!',
      en: 'Mundial 26! Live match commentary voice ready in English!',
      es: '¡Mundial 26! ¡Voz de narración lista en Español!',
      fr: 'Mundial 26 ! Voix du commentateur prête en Français !',
      it: 'Mundial 26! Voce della telecronaca pronta in Italiano!',
      de: 'Mundial 26! Live-Kommentarstimme bereit auf Deutsch!',
    };
    audioSynth.speakPtBr(samples[language] ?? samples.pt, true);
  };

  const handleClearSaves = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4500);
      return;
    }
    onResetLocalData?.();
    setConfirmReset(false);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 3500);
  };

  const handleExportSaveJson = () => {
    try {
      const keys: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('fsm_br_')) {
          const val = localStorage.getItem(k);
          if (val !== null) keys[k] = val;
        }
      }
      const payload = {
        app: 'Mundial 26',
        version: '2027.1',
        exportedAt: new Date().toISOString(),
        keys,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mundial26-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupNotice({
        type: 'ok',
        message: `Save exportado com ${Object.keys(keys).length} módulos salvos.`,
      });
    } catch {
      setBackupNotice({
        type: 'err',
        message: 'Não foi possível exportar os dados locais.',
      });
    }
  };

  const handleImportSaveJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '{}'));
        const source: Record<string, unknown> =
          parsed && typeof parsed === 'object' && parsed.keys && typeof parsed.keys === 'object'
            ? (parsed.keys as Record<string, unknown>)
            : (parsed as Record<string, unknown>);

        let restoredCount = 0;
        Object.entries(source).forEach(([k, v]) => {
          if (k.startsWith('fsm_br_') && typeof v === 'string') {
            localStorage.setItem(k, v);
            restoredCount += 1;
          }
        });

        if (restoredCount === 0) {
          setBackupNotice({
            type: 'err',
            message: 'Arquivo JSON válido, mas nenhum dado compatível do Mundial 26 foi encontrado.',
          });
          return;
        }

        setBackupNotice({
          type: 'ok',
          message: `Save restaurado (${restoredCount} registros). Recarregue o jogo para aplicar imediatamente.`,
          canReload: true,
        });
      } catch {
        setBackupNotice({
          type: 'err',
          message: 'Arquivo inválido. Selecione um JSON exportado pelo Mundial 26.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleExportDatabaseJson = () => {
    try {
      const keys: Record<string, string> = {};
      DB_EXPORT_KEYS.forEach((k) => {
        const val = localStorage.getItem(k);
        if (val !== null) keys[k] = val;
      });
      const payload = {
        app: 'Mundial 26',
        type: 'database_elencos',
        version: '2027.3',
        exportedAt: new Date().toISOString(),
        keys,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mundial26-elencos-db-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDbNotice({
        type: 'ok',
        message: `Banco de Elencos exportado (${Object.keys(keys).length} coleções).`,
      });
    } catch {
      setDbNotice({
        type: 'err',
        message: 'Não foi possível exportar o banco de elencos.',
      });
    }
  };

  const handleImportDatabaseJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '{}'));
        const source: Record<string, unknown> =
          parsed && typeof parsed === 'object' && parsed.keys && typeof parsed.keys === 'object'
            ? (parsed.keys as Record<string, unknown>)
            : (parsed as Record<string, unknown>);

        const allowed = new Set<string>(DB_EXPORT_KEYS);
        let restoredCount = 0;
        Object.entries(source).forEach(([k, v]) => {
          if (allowed.has(k) && typeof v === 'string') {
            JSON.parse(v); // Schema sanity check
            localStorage.setItem(k, v);
            restoredCount += 1;
          }
        });

        if (restoredCount === 0) {
          setDbNotice({
            type: 'err',
            message: 'Nenhum registro válido de elencos/jogadores encontrado no JSON.',
          });
          return;
        }

        setDbNotice({
          type: 'ok',
          message: `Banco de Elencos importado (${restoredCount} coleções). Recarregue para aplicar.`,
          canReload: true,
        });
      } catch {
        setDbNotice({
          type: 'err',
          message: 'Arquivo JSON de elencos inválido ou corrompido.',
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      <header className="border-b border-white/10 bg-[#0b1216] px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.backHome}
            </button>
            <div>
              <h1 className="font-display font-extrabold text-3xl text-white flex items-center gap-2.5">
                <Settings className="w-6 h-6 text-emerald-400" />
                {t.settingsTitle}
              </h1>
              <p className="text-xs text-slate-400">{t.settingsSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111b20] border border-emerald-400/30 text-xs font-bold text-emerald-300">
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>{option.nativeName}</span>
            <span className="text-slate-500 font-mono-tabular">({option.shortTag})</span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-6 space-y-6">
        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['language', t.settingsTabLanguage, Globe],
              ['audio', t.settingsTabAudio, Volume2],
              ['controls', t.settingsTabControls, Gamepad2],
              ['display', t.settingsTabDisplay, Monitor],
              ['patchnotes', 'Notas v2027', FileText],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#0d1519] border border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: LANGUAGE MODE */}
        {tab === 'language' && (
          <section className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                  <Globe className="w-5 h-5 text-emerald-400" />
                  {t.settingsLanguageHeading}
                </h2>
                <p className="text-xs text-slate-400 mt-1">{t.settingsLanguageDesc}</p>
              </div>
              <span className="text-[11px] text-emerald-300 font-semibold">
                {t.settingsCommentarySyncNote}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setLanguage(opt.code);
                      setVoiceUri(null);
                    }}
                    className={`flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400 shadow-lg shadow-emerald-950/30'
                        : 'bg-[#080e11] border-white/10 hover:border-white/25 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-lg flex items-center justify-center font-mono-tabular font-extrabold text-xs shrink-0 border"
                        style={{
                          backgroundColor: `${opt.accentHex}20`,
                          borderColor: `${opt.accentHex}55`,
                          color: opt.accentHex,
                        }}
                      >
                        {opt.shortTag}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-white truncate">
                          {opt.nativeName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {opt.name} · {opt.regionLabel}
                        </div>
                      </div>
                    </div>

                    {active && (
                      <div className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase shrink-0">
                        <Check className="w-3 h-3" />
                        {t.settingsActiveBadge}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 2: AUDIO & NARRATION */}
        {tab === 'audio' && (
          <section className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                <Volume2 className="w-5 h-5 text-amber-400" />
                {t.settingsAudioHeading}
              </h2>
              <button
                type="button"
                onClick={handleTestVoice}
                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                {t.settingsTestVoice} ({option.shortTag})
              </button>
            </div>

            <AudioMixerPanel />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#080e11] border border-white/10 cursor-pointer">
                <span className="text-xs font-bold text-slate-200">{t.settingsVoiceEnabled}</span>
                <input
                  type="checkbox"
                  checked={speechEnabled}
                  onChange={(e) => setSpeechEnabled(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#080e11] border border-white/10 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-amber-300 block">
                    {t.settingsAiCommentary}
                  </span>
                  <span className="text-[11px] text-slate-400">{t.settingsAiCommentaryDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={aiNarrationEnabled}
                  onChange={(e) => setAiNarrationEnabled(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>

              <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-2">
                <div className="flex justify-between text-xs text-slate-300 font-semibold">
                  <span>{t.settingsVoiceSpeed}</span>
                  <span className="font-mono-tabular text-amber-300">{voiceRate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.3}
                  step={0.05}
                  value={voiceRate}
                  onChange={(e) => setVoiceRate(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-2">
                <label className="block text-xs text-slate-300 font-semibold">
                  {t.settingsNarratorVoice} ({option.bcp47})
                </label>
                <select
                  value={voiceUri ?? ''}
                  onChange={(e) => setVoiceUri(e.target.value || null)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                >
                  <option value="">{t.settingsAutoVoice}</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: CONTROLS */}
        {tab === 'controls' && (
          <section className="bg-[#0d1519] border border-white/10 rounded-xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display font-extrabold text-xl text-white">
                  {t.settingsControlsHeading}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setControls({ ...DEFAULT_CONTROL_BINDINGS });
                    setAnalog({ ...DEFAULT_ANALOG });
                    setListeningAction(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.settingsResetControls}
                </button>
              </div>

              {CONTROL_ITEMS.map((item) => {
                const active = listeningAction === item.key;
                const label =
                  language === 'es' ? item.labelEs : language === 'pt' ? item.labelPt : item.labelEn;
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border ${
                      active ? 'bg-amber-500/15 border-amber-400' : 'bg-[#080e11] border-white/10'
                    }`}
                  >
                    <span className="text-xs font-semibold text-slate-200">{label}</span>
                    <button
                      type="button"
                      onClick={() => setListeningAction(active ? null : item.key)}
                      className={`min-w-[100px] px-3 py-1 rounded text-xs font-mono-tabular font-bold cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 hover:bg-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {active ? '...' : formatKeyCode(controls[item.key] ?? DEFAULT_CONTROL_BINDINGS[item.key])}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-4">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-bold text-slate-200">{t.settingsTouchAnalog}</span>
                  <input
                    type="checkbox"
                    checked={analog.enabled}
                    onChange={(e) => setAnalog((prev) => ({ ...prev, enabled: e.target.checked }))}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer"
                  />
                </label>

                <div>
                  <div className="text-xs text-slate-400 mb-2">{t.settingsAnalogSize}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setAnalog((prev) => ({ ...prev, size: sz }))}
                        className={`py-2 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                          analog.size === sz
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>{t.settingsAnalogOpacity}</span>
                    <span className="font-mono-tabular text-slate-200">
                      {Math.round(analog.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.55}
                    max={1}
                    step={0.05}
                    value={analog.opacity}
                    onChange={(e) =>
                      setAnalog((prev) => ({ ...prev, opacity: Number(e.target.value) }))
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: DISPLAY & DATA */}
        {tab === 'display' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                <Monitor className="w-5 h-5 text-sky-400" />
                {t.settingsDisplayHeading}
              </h2>
              <div className="text-xs text-slate-400">{t.settingsGraphicsQuality}</div>
              <div className="space-y-2">
                {(
                  [
                    ['high', t.settingsQualityHigh],
                    ['balanced', t.settingsQualityBalanced],
                    ['performance', t.settingsQualityPerf],
                  ] as const
                ).map(([q, label]) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setGraphicsQuality(q)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      graphicsQuality === q
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                        : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span>{label}</span>
                    {graphicsQuality === q && <Check className="w-4 h-4 text-emerald-400" />}
                  </button>
                ))}
              </div>

              {/* Device Control Profile Selector */}
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  Perfil de Controle (PC / Console / Celular / Tablet)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['desktop', Monitor, 'Computador (PC)'],
                      ['console', Gamepad2, 'Console (Controle)'],
                      ['mobile', Smartphone, 'Celular (Touch)'],
                      ['tablet', Tablet, 'Tablet (Botões Pro)'],
                    ] as const
                  ).map(([pid, PIcon, label]) => {
                    const active = deviceProfile === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onChangeDeviceProfile?.(pid)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <PIcon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-4">
              <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-400" />
                {t.settingsDataHeading}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">{t.settingsDataDesc}</p>

              {/* Multi-Slot Career Saves (Slots 1-3 #431) */}
              {onSwitchCareerSlot && (
                <div className="p-3.5 rounded-xl bg-[#080e11] border border-sky-400/25 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-sky-300">
                      Slots de Carreira Salvos (1 a 3)
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      Ativo: Slot {activeCareerSlot}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map((slotNum) => {
                      let label = 'Vazio';
                      try {
                        const raw = localStorage.getItem(`fsm_br_career_slot_${slotNum}`);
                        if (raw) {
                          const parsed = JSON.parse(raw);
                          if (parsed?.clubId) label = `${parsed.clubId.toUpperCase()} · ${parsed.seasonYear ?? 2026}`;
                        }
                      } catch {
                        // ignore
                      }
                      const isCurrent = activeCareerSlot === slotNum;
                      return (
                        <button
                          key={slotNum}
                          type="button"
                          onClick={() => onSwitchCareerSlot(slotNum)}
                          className={`p-2 rounded-lg border text-left cursor-pointer ${
                            isCurrent
                              ? 'bg-sky-500/20 border-sky-400 text-white'
                              : 'bg-[#0d1519] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-extrabold">Slot {slotNum}</div>
                          <div className="text-[10px] text-slate-400 truncate">{label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Save Export / Import (#23) */}
              <div className="p-3.5 rounded-xl bg-[#080e11] border border-emerald-400/25 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-300">
                  Backup &amp; Restauração do Progresso (.json)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportSaveJson}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    Exportar Save (.json)
                  </button>
                  <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-extrabold text-xs cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    Importar Save (.json)
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportSaveJson}
                      className="hidden"
                    />
                  </label>
                </div>

                {backupNotice && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] font-semibold space-y-2 ${
                      backupNotice.type === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    <div>{backupNotice.message}</div>
                    {backupNotice.canReload && (
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Recarregar para Aplicar
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Banco de Dados & Elencos (.json) (#520) */}
              <div className="p-3.5 rounded-xl bg-[#080e11] border border-amber-400/25 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-amber-300">
                    Banco de Dados &amp; Elencos (.json)
                  </span>
                  {onOpenPlayerCreator && (
                    <button
                      type="button"
                      onClick={onOpenPlayerCreator}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      <Users className="w-3 h-3 text-emerald-400" />
                      Editor de Elencos
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportDatabaseJson}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    Exportar Elencos (.json)
                  </button>
                  <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-extrabold text-xs cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    Importar Elencos (.json)
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportDatabaseJson}
                      className="hidden"
                    />
                  </label>
                </div>

                {dbNotice && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] font-semibold space-y-2 ${
                      dbNotice.type === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    <div>{dbNotice.message}</div>
                    {dbNotice.canReload && (
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Recarregar para Aplicar
                      </button>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleClearSaves}
                className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-xs cursor-pointer transition-colors ${
                  confirmReset
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-300'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                {confirmReset ? t.settingsResetConfirm : t.settingsResetAll}
              </button>

              {resetSuccess && (
                <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-300 text-center">
                  {t.settingsResetDone}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 5: PATCH NOTES (#50) */}
        {tab === 'patchnotes' && (
          <section className="bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-400" />
                  Notas de Atualização — Mundial 26 (Edição 2027)
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Resumo completo das atualizações de elenco, realismo em campo, mercado e mundo aberto.
                </p>
              </div>
              <span className="px-3 py-1 rounded bg-emerald-500/15 border border-emerald-400/35 text-xs font-mono-tabular font-bold text-emerald-300">
                Build 2027.3 · Pacote 501–520 + UT 26 Ativo
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {[
                {
                  title: 'Abertura Mundial 26, Ultimate Team 26 & Controles Touch',
                  color: 'text-amber-300 border-amber-400/25',
                  items: [
                    'Abertura cinematográfica Mundial 26 com trio histórico e seleção imediata de dispositivo.',
                    'Ultimate Team 26 com Cartas Ouro/Ídolo/TOTW, Química 0–33, Loja de Pacotes (Walkout), Mercado e DME.',
                    'Controles exclusivos na tela para Celular e Tablet (Trocar, Drible, Chute Colocado) e mapeamento Console/PC.',
                  ],
                },
                {
                  title: 'Motor 3D, Árbitros, VAR & Prorrogação/Pênaltis',
                  color: 'text-emerald-300 border-emerald-400/25',
                  items: [
                    'VAR com revisão de toque de mão na área e cobrança de pênalti automática no placar ao vivo.',
                    'Prorrogação (90’ → 120’) e disputa interativa por pênaltis em jogos eliminatórios empatados.',
                    'Gramado molhado sob chuva, fadiga muscular tardia (DM), super-subs e pressão total da IA buscando virada.',
                  ],
                },
                {
                  title: 'Vestiário, Cláusulas, Finanças & Banco de Dados',
                  color: 'text-sky-300 border-sky-400/25',
                  items: [
                    'Cláusula contra ex-clube em empréstimos, risco de recaída no DM e coletiva provocadora acendendo clássicos.',
                    'Público pagante dinâmico (renda escalonada em clássicos e decisões) e cenários da última rodada.',
                    'Exportação e importação dedicada de Banco de Dados & Elencos em JSON + Editor de Jogadores integrado.',
                  ],
                },
                {
                  title: 'Slots 1–3, Súmula Exportável & Brasileirão 2027',
                  color: 'text-violet-300 border-violet-400/25',
                  items: [
                    '3 Slots independentes de Carreira de Técnico com troca instantânea e backup completo em JSON.',
                    'Resumo Pós-Jogo com linha do tempo, Virada Histórica, Super-Sub, Pênaltis e Copiar Súmula Oficial.',
                    'Divisões nacionais 2027 atualizadas (acessos e rebaixamentos das Séries A, B, C e D) e Eleições 2026/2028/2030.',
                  ],
                },
              ].map((block) => (
                <div
                  key={block.title}
                  className={`p-4 rounded-xl bg-[#080e11] border ${block.color} space-y-2`}
                >
                  <h3 className={`font-display font-bold text-base ${block.color.split(' ')[0]}`}>
                    {block.title}
                  </h3>
                  <ul className="space-y-1.5 text-slate-300 leading-relaxed list-disc pl-4">
                    {block.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

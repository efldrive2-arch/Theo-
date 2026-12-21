import { BroadcastStyle, ChantDrumStyle, ChantMotif } from '../types/football';

export type AudioConnectionState = 'idle' | 'ready' | 'reconnecting' | 'degraded' | 'error';

export interface AudioEngineStatus {
  connectionState: AudioConnectionState;
  narrationSpeaking: boolean;
  narrationText: string;
  lastError: string | null;
  reconnectAttempt: number;
  aiDegradedUntil: number;
  pendingNarrationCount: number;
}

export interface AiNarrationRequest {
  eventType: string;
  minute: number;
  broadcastStyle: BroadcastStyle;
  clubName: string;
  opponentName: string;
  playerName?: string;
  playerInName?: string;
  stadiumName?: string;
  homeScore?: number;
  awayScore?: number;
  chantTitle?: string;
  withAudio: boolean;
  fallbackText?: string;
  highEnergy?: boolean;
  speechEnabled?: boolean;
}

export interface AiNarrationResponse {
  text?: string;
  audioBase64?: string | null;
  mimeType?: string | null;
  isAi?: boolean;
  error?: string;
}

interface ActiveStreamSpec {
  streamUrl: string;
  volume: number;
  bpm: number;
  token: number;
  lastPositionSec: number;
}

const STREAM_RETRY_DELAYS_MS = [600, 1400, 2800];
const AI_RETRY_DELAYS_MS = [450, 1100, 2200];
const AI_DEGRADED_COOLDOWN_MS = 18000;
export const AUDIO_MIXER_STORAGE_KEY = 'fsm_br_audio_mixer_v1';

export type IntroAnthemMode = 'club_home' | 'club_away' | 'national' | 'state';
export type StadiumAcousticPreset =
  | 'maracana_aberto'
  | 'caldeirao'
  | 'tunel_eco'
  | 'transmissao_tv';

export interface AnthemPlaybackState {
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'error';
  source: 'real' | 'synth' | null;
  title: string;
  subtitle: string;
  clubId: string | null;
  audioKey: string | null;
  lyrics: string[];
  bpm: number;
  currentTimeSec: number;
  durationSec: number;
  error: string | null;
}

export const IDLE_ANTHEM_PLAYBACK: AnthemPlaybackState = {
  status: 'idle',
  source: null,
  title: '',
  subtitle: '',
  clubId: null,
  audioKey: null,
  lyrics: [],
  bpm: 120,
  currentTimeSec: 0,
  durationSec: 0,
  error: null,
};

export interface AudioMixerSettings {
  narrationVolume: number; // 0..1
  anthemVolume: number; // 0..1
  effectsVolume: number; // 0..1
  anthemsEnabled: boolean;
  autoPlayAnthemOnIntro: boolean;
  autoChantsInMatch: boolean;
  autoGoalChants: boolean;
  autoPressureChants: boolean;
  neverOverlapAudio: boolean;
  introAnthemMode: IntroAnthemMode;
  stadiumAcousticPreset: StadiumAcousticPreset;
}

export const DEFAULT_AUDIO_MIXER: AudioMixerSettings = {
  narrationVolume: 0.85,
  anthemVolume: 0.65,
  effectsVolume: 0.55,
  anthemsEnabled: true,
  autoPlayAnthemOnIntro: true,
  autoChantsInMatch: false,
  autoGoalChants: true,
  autoPressureChants: true,
  neverOverlapAudio: true,
  introAnthemMode: 'club_home',
  stadiumAcousticPreset: 'maracana_aberto',
};

function isValidIntroAnthemMode(v: unknown): v is IntroAnthemMode {
  return v === 'club_home' || v === 'club_away' || v === 'national' || v === 'state';
}

function isValidAcousticPreset(v: unknown): v is StadiumAcousticPreset {
  return (
    v === 'maracana_aberto' ||
    v === 'caldeirao' ||
    v === 'tunel_eco' ||
    v === 'transmissao_tv'
  );
}

function loadAudioMixerSettings(): AudioMixerSettings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_AUDIO_MIXER };
    const raw = localStorage.getItem(AUDIO_MIXER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_MIXER };
    const parsed = JSON.parse(raw) as Partial<AudioMixerSettings>;
    return {
      narrationVolume:
        typeof parsed.narrationVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.narrationVolume))
          : DEFAULT_AUDIO_MIXER.narrationVolume,
      anthemVolume:
        typeof parsed.anthemVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.anthemVolume))
          : DEFAULT_AUDIO_MIXER.anthemVolume,
      effectsVolume:
        typeof parsed.effectsVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.effectsVolume))
          : DEFAULT_AUDIO_MIXER.effectsVolume,
      anthemsEnabled:
        typeof parsed.anthemsEnabled === 'boolean'
          ? parsed.anthemsEnabled
          : DEFAULT_AUDIO_MIXER.anthemsEnabled,
      autoPlayAnthemOnIntro:
        typeof parsed.autoPlayAnthemOnIntro === 'boolean'
          ? parsed.autoPlayAnthemOnIntro
          : DEFAULT_AUDIO_MIXER.autoPlayAnthemOnIntro,
      autoChantsInMatch:
        typeof parsed.autoChantsInMatch === 'boolean'
          ? parsed.autoChantsInMatch
          : DEFAULT_AUDIO_MIXER.autoChantsInMatch,
      autoGoalChants:
        typeof parsed.autoGoalChants === 'boolean'
          ? parsed.autoGoalChants
          : DEFAULT_AUDIO_MIXER.autoGoalChants,
      autoPressureChants:
        typeof parsed.autoPressureChants === 'boolean'
          ? parsed.autoPressureChants
          : DEFAULT_AUDIO_MIXER.autoPressureChants,
      neverOverlapAudio:
        typeof parsed.neverOverlapAudio === 'boolean'
          ? parsed.neverOverlapAudio
          : DEFAULT_AUDIO_MIXER.neverOverlapAudio,
      introAnthemMode: isValidIntroAnthemMode(parsed.introAnthemMode)
        ? parsed.introAnthemMode
        : DEFAULT_AUDIO_MIXER.introAnthemMode,
      stadiumAcousticPreset: isValidAcousticPreset(parsed.stadiumAcousticPreset)
        ? parsed.stadiumAcousticPreset
        : DEFAULT_AUDIO_MIXER.stadiumAcousticPreset,
    };
  } catch {
    return { ...DEFAULT_AUDIO_MIXER };
  }
}

class FootballAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterSfxGain: GainNode | null = null;
  private masterAnthemGain: GainNode | null = null;
  private anthemEqFilter: BiquadFilterNode | null = null;
  private anthemDelayNode: DelayNode | null = null;
  private anthemDelayFeedback: GainNode | null = null;
  private anthemDelayWet: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdStarted = false;
  private crowdDesired = false;
  private crowdFadeTimer: ReturnType<typeof setTimeout> | null = null;
  private pressAmbienceGain: GainNode | null = null;
  private pressAmbienceNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private pressAmbienceRoom: 'press' | 'board' | null = null;
  private pressFlashTimer: ReturnType<typeof setTimeout> | null = null;
  private travelAmbienceGain: GainNode | null = null;
  private travelAmbienceNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private travelAmbienceMode: 'airplane' | 'bus' | 'tunnel' | null = null;

  private mixer: AudioMixerSettings = loadAudioMixerSettings();
  private mixerListeners = new Set<(mixer: AudioMixerSettings) => void>();

  private anthemPlayback: AnthemPlaybackState = { ...IDLE_ANTHEM_PLAYBACK };
  private anthemPlaybackListeners = new Set<(state: AnthemPlaybackState) => void>();
  private anthemProgressTimer: ReturnType<typeof setInterval> | null = null;
  private lastAnthemRequest: {
    audioKey?: string;
    query?: string;
    melodyHz: number[];
    bpm?: number;
    fallbackNational?: boolean;
    volume?: number;
    preferSynth?: boolean;
    meta?: { title?: string; subtitle?: string; clubId?: string | null; lyrics?: string[] };
  } | null = null;

  private chantActiveUntil = 0;
  private chantStartAt = 0;
  private chantBpm = 124;
  private activeAnthemAudio: HTMLAudioElement | null = null;
  private synthSessionGain: GainNode | null = null;
  private anthemToken = 0;
  private activeStreamSpec: ActiveStreamSpec | null = null;
  private streamRetryCount = 0;
  private streamRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private streamStallTimer: ReturnType<typeof setTimeout> | null = null;

  // Persistent AI Narration & Speech state (survives component unmounts & screen transitions)
  private activeNarrationAudio: HTMLAudioElement | null = null;
  private narrationToken = 0;
  private voiceRateScale = 1.0;
  private preferredVoiceUri: string | null = null;
  private consecutiveAiFailures = 0;
  private pendingNarrationCount = 0;
  private lastNarrationSpokenAt = 0;
  private speechWatchdogTimer: ReturnType<typeof setInterval> | null = null;
  private speechStartedAt = 0;
  private trophyNarrationTimer: ReturnType<typeof setTimeout> | null = null;
  private activeFanfareGain: GainNode | null = null;
  private activeFanfareNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private pendingRecoveryAction: (() => void) | null = null;
  private lifecycleBound = false;

  private status: AudioEngineStatus = {
    connectionState: 'idle',
    narrationSpeaking: false,
    narrationText: '',
    lastError: null,
    reconnectAttempt: 0,
    aiDegradedUntil: 0,
    pendingNarrationCount: 0,
  };
  private statusListeners = new Set<(status: AudioEngineStatus) => void>();

  constructor() {
    this.bindBrowserLifecycle();
  }

  public getMixerSettings(): AudioMixerSettings {
    return { ...this.mixer };
  }

  public subscribeMixer(listener: (mixer: AudioMixerSettings) => void): () => void {
    this.mixerListeners.add(listener);
    listener(this.getMixerSettings());
    return () => {
      this.mixerListeners.delete(listener);
    };
  }

  public setMixerSettings(patch: Partial<AudioMixerSettings>) {
    this.mixer = {
      ...this.mixer,
      ...patch,
      narrationVolume:
        patch.narrationVolume !== undefined
          ? Math.max(0, Math.min(1, patch.narrationVolume))
          : this.mixer.narrationVolume,
      anthemVolume:
        patch.anthemVolume !== undefined
          ? Math.max(0, Math.min(1, patch.anthemVolume))
          : this.mixer.anthemVolume,
      effectsVolume:
        patch.effectsVolume !== undefined
          ? Math.max(0, Math.min(1, patch.effectsVolume))
          : this.mixer.effectsVolume,
    };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(AUDIO_MIXER_STORAGE_KEY, JSON.stringify(this.mixer));
      }
    } catch {
      // ignore
    }

    if (!this.mixer.anthemsEnabled || this.mixer.anthemVolume <= 0.01) {
      this.stopAnthem();
    } else if (this.activeAnthemAudio) {
      this.activeAnthemAudio.volume = this.mixer.anthemVolume;
    }

    if (this.mixer.narrationVolume <= 0.01) {
      this.stopNarration();
    } else if (this.activeNarrationAudio) {
      this.activeNarrationAudio.volume = this.mixer.narrationVolume;
    }

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterSfxGain) {
        this.masterSfxGain.gain.setTargetAtTime(this.muted ? 0 : this.mixer.effectsVolume, now, 0.06);
      }
      if (this.masterAnthemGain) {
        const aGain = this.muted || !this.mixer.anthemsEnabled ? 0 : this.mixer.anthemVolume;
        this.masterAnthemGain.gain.setTargetAtTime(aGain, now, 0.06);
      }
      this.applyAcousticPresetToBus(this.mixer.stadiumAcousticPreset);
    }

    const snapshot = this.getMixerSettings();
    for (const l of this.mixerListeners) {
      l(snapshot);
    }
  }

  public getAnthemPlaybackState(): AnthemPlaybackState {
    return { ...this.anthemPlayback, lyrics: [...this.anthemPlayback.lyrics] };
  }

  public subscribeAnthemPlayback(listener: (state: AnthemPlaybackState) => void): () => void {
    this.anthemPlaybackListeners.add(listener);
    listener(this.getAnthemPlaybackState());
    return () => {
      this.anthemPlaybackListeners.delete(listener);
    };
  }

  private updateAnthemPlayback(patch: Partial<AnthemPlaybackState>) {
    this.anthemPlayback = { ...this.anthemPlayback, ...patch };
    const snap = this.getAnthemPlaybackState();
    for (const l of this.anthemPlaybackListeners) {
      l(snap);
    }
  }

  private clearAnthemProgressTimer() {
    if (this.anthemProgressTimer) {
      clearInterval(this.anthemProgressTimer);
      this.anthemProgressTimer = null;
    }
  }

  private startAnthemProgressTimer() {
    this.clearAnthemProgressTimer();
    this.anthemProgressTimer = setInterval(() => {
      if (this.activeAnthemAudio) {
        const dur = Number.isFinite(this.activeAnthemAudio.duration)
          ? this.activeAnthemAudio.duration
          : this.anthemPlayback.durationSec;
        this.updateAnthemPlayback({
          currentTimeSec: this.activeAnthemAudio.currentTime || 0,
          durationSec: dur || 0,
          status: this.activeAnthemAudio.paused ? 'paused' : 'playing',
        });
      } else if (this.anthemPlayback.status === 'playing' && this.anthemPlayback.source === 'synth') {
        const elapsed = Math.max(0, (performance.now() - this.chantStartAt) / 1000);
        if (elapsed >= this.anthemPlayback.durationSec && this.anthemPlayback.durationSec > 0) {
          this.clearAnthemProgressTimer();
          this.updateAnthemPlayback({ status: 'idle', currentTimeSec: 0 });
        } else {
          this.updateAnthemPlayback({ currentTimeSec: elapsed });
        }
      } else {
        this.clearAnthemProgressTimer();
      }
    }, 250);
  }

  public pauseAnthem() {
    if (this.activeAnthemAudio && !this.activeAnthemAudio.paused) {
      try {
        this.activeAnthemAudio.pause();
        this.updateAnthemPlayback({ status: 'paused' });
      } catch {
        // ignore
      }
      return;
    }
    if (this.anthemPlayback.source === 'synth' && this.anthemPlayback.status === 'playing') {
      this.stopAnthem();
    }
  }

  public resumeAnthem() {
    if (this.activeAnthemAudio && this.activeAnthemAudio.paused && !this.muted) {
      this.activeAnthemAudio
        .play()
        .then(() => {
          this.updateAnthemPlayback({ status: 'playing', error: null });
          this.startAnthemProgressTimer();
        })
        .catch(() => {
          this.updateAnthemPlayback({
            status: 'error',
            error: 'Clique novamente para liberar o áudio do navegador.',
          });
        });
      return;
    }
    if (this.lastAnthemRequest) {
      void this.playRealAnthem(this.lastAnthemRequest);
    }
  }

  public seekAnthem(seconds: number) {
    if (!this.activeAnthemAudio) return;
    const dur = Number.isFinite(this.activeAnthemAudio.duration)
      ? this.activeAnthemAudio.duration
      : 0;
    if (dur <= 0) return;
    const clamped = Math.max(0, Math.min(dur - 0.1, seconds));
    try {
      this.activeAnthemAudio.currentTime = clamped;
      this.updateAnthemPlayback({ currentTimeSec: clamped });
    } catch {
      // ignore unseekable stream
    }
  }

  public replayAnthem() {
    if (this.activeAnthemAudio) {
      try {
        this.activeAnthemAudio.currentTime = 0;
        if (!this.muted) {
          void this.activeAnthemAudio.play();
          this.updateAnthemPlayback({ status: 'playing', currentTimeSec: 0, error: null });
          this.startAnthemProgressTimer();
        }
        return;
      } catch {
        // fall through to full replay
      }
    }
    if (this.lastAnthemRequest) {
      void this.playRealAnthem(this.lastAnthemRequest);
    }
  }

  private applyAcousticPresetToBus(preset: StadiumAcousticPreset) {
    if (!this.ctx || !this.anthemEqFilter || !this.anthemDelayNode || !this.anthemDelayFeedback || !this.anthemDelayWet) {
      return;
    }
    const now = this.ctx.currentTime;
    if (preset === 'tunel_eco') {
      this.anthemEqFilter.type = 'lowpass';
      this.anthemEqFilter.frequency.setTargetAtTime(2400, now, 0.1);
      this.anthemEqFilter.Q.setTargetAtTime(1.1, now, 0.1);
      this.anthemDelayNode.delayTime.setTargetAtTime(0.24, now, 0.08);
      this.anthemDelayFeedback.gain.setTargetAtTime(0.36, now, 0.08);
      this.anthemDelayWet.gain.setTargetAtTime(0.32, now, 0.08);
    } else if (preset === 'caldeirao') {
      this.anthemEqFilter.type = 'lowshelf';
      this.anthemEqFilter.frequency.setTargetAtTime(260, now, 0.1);
      this.anthemEqFilter.gain.setTargetAtTime(5.5, now, 0.1);
      this.anthemDelayNode.delayTime.setTargetAtTime(0.16, now, 0.08);
      this.anthemDelayFeedback.gain.setTargetAtTime(0.22, now, 0.08);
      this.anthemDelayWet.gain.setTargetAtTime(0.18, now, 0.08);
    } else if (preset === 'transmissao_tv') {
      this.anthemEqFilter.type = 'highshelf';
      this.anthemEqFilter.frequency.setTargetAtTime(2200, now, 0.1);
      this.anthemEqFilter.gain.setTargetAtTime(2.5, now, 0.1);
      this.anthemDelayNode.delayTime.setTargetAtTime(0.06, now, 0.08);
      this.anthemDelayFeedback.gain.setTargetAtTime(0.04, now, 0.08);
      this.anthemDelayWet.gain.setTargetAtTime(0.03, now, 0.08);
    } else {
      // maracana_aberto
      this.anthemEqFilter.type = 'lowpass';
      this.anthemEqFilter.frequency.setTargetAtTime(5600, now, 0.1);
      this.anthemEqFilter.Q.setTargetAtTime(0.7, now, 0.1);
      this.anthemDelayNode.delayTime.setTargetAtTime(0.19, now, 0.08);
      this.anthemDelayFeedback.gain.setTargetAtTime(0.2, now, 0.08);
      this.anthemDelayWet.gain.setTargetAtTime(0.16, now, 0.08);
    }
  }

  public applyNightQuietMode() {
    this.setMixerSettings({
      narrationVolume: 0.28,
      anthemVolume: 0,
      effectsVolume: 0.15,
      anthemsEnabled: false,
      autoPlayAnthemOnIntro: false,
      autoChantsInMatch: false,
      autoGoalChants: false,
      autoPressureChants: false,
      neverOverlapAudio: true,
    });
  }

  private bindBrowserLifecycle() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    window.addEventListener('online', () => {
      this.consecutiveAiFailures = 0;
      this.updateStatus({
        aiDegradedUntil: 0,
        lastError: null,
        reconnectAttempt: 0,
        connectionState: 'ready',
      });
      void this.reconnectAudio();
    });

    window.addEventListener('offline', () => {
      this.updateStatus({
        connectionState: 'degraded',
        lastError: 'Conexão de rede perdida. Usando áudio local com reconexão automática.',
      });
    });

    window.addEventListener('focus', () => {
      void this.recoverPlaybackAfterResume();
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void this.recoverPlaybackAfterResume();
        }
      });
    }

    const onUserGesture = () => {
      if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
        this.ctx.resume().catch(() => {});
      }
      if (this.pendingRecoveryAction && !this.muted) {
        const fn = this.pendingRecoveryAction;
        this.pendingRecoveryAction = null;
        fn();
      }
    };
    window.addEventListener('pointerdown', onUserGesture, { passive: true });
    window.addEventListener('keydown', onUserGesture, { passive: true });

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore speech init issues
      }
    }
  }

  private updateStatus(patch: Partial<AudioEngineStatus>) {
    this.status = {
      ...this.status,
      ...patch,
      pendingNarrationCount: this.pendingNarrationCount,
    };
    this.statusListeners.forEach((listener) => {
      try {
        listener(this.status);
      } catch {
        // never let a stale subscriber break audio status dispatch
      }
    });
  }

  public getStatus(): AudioEngineStatus {
    return { ...this.status };
  }

  public subscribeStatus(listener: (status: AudioEngineStatus) => void): () => void {
    this.statusListeners.add(listener);
    try {
      listener(this.getStatus());
    } catch {
      // ignore initial listener error
    }
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private clearStreamTimers() {
    if (this.streamRetryTimer) {
      clearTimeout(this.streamRetryTimer);
      this.streamRetryTimer = null;
    }
    if (this.streamStallTimer) {
      clearTimeout(this.streamStallTimer);
      this.streamStallTimer = null;
    }
  }

  private clearSpeechWatchdog() {
    if (this.speechWatchdogTimer) {
      clearInterval(this.speechWatchdogTimer);
      this.speechWatchdogTimer = null;
    }
  }

  private startSpeechWatchdog() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.clearSpeechWatchdog();
    this.speechStartedAt = performance.now();
    this.speechWatchdogTimer = setInterval(() => {
      try {
        const synth = window.speechSynthesis;
        if (synth.paused) {
          synth.resume();
        }
        // Prevent Chrome speechSynthesis stuck speaking=true forever
        if (!synth.speaking && !synth.pending) {
          this.clearSpeechWatchdog();
          if (this.status.narrationSpeaking && !this.activeNarrationAudio) {
            this.updateStatus({ narrationSpeaking: false, narrationText: '' });
          }
        } else if (performance.now() - this.speechStartedAt > 24000) {
          synth.cancel();
          this.clearSpeechWatchdog();
          this.updateStatus({ narrationSpeaking: false, narrationText: '' });
        }
      } catch {
        this.clearSpeechWatchdog();
      }
    }, 1500);
  }

  private async recoverPlaybackAfterResume() {
    if (this.muted) return;
    if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
      try {
        await this.ctx.resume();
      } catch {
        // wait for gesture
      }
    }
    if (this.crowdDesired && !this.crowdStarted) {
      this.startCrowdAmbience();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
    }
    if (
      this.activeAnthemAudio &&
      this.activeAnthemAudio.paused &&
      !this.activeAnthemAudio.ended &&
      this.activeStreamSpec
    ) {
      this.activeAnthemAudio.play().catch(() => {});
    }
  }

  public async reconnectAudio(): Promise<boolean> {
    if (this.muted) return false;
    this.updateStatus({ connectionState: 'reconnecting', reconnectAttempt: this.status.reconnectAttempt + 1 });

    try {
      if (this.ctx && this.ctx.state === 'closed') {
        this.ctx = null;
        this.crowdGain = null;
        this.crowdFilter = null;
        this.crowdSource = null;
        this.crowdStarted = false;
      }
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (this.crowdDesired && !this.crowdStarted) {
        this.startCrowdAmbience();
      }
      if (this.activeStreamSpec && this.activeStreamSpec.token === this.anthemToken && !this.activeAnthemAudio) {
        this.attemptStreamReconnect(this.activeStreamSpec);
      }

      this.consecutiveAiFailures = 0;
      this.updateStatus({
        connectionState: 'ready',
        lastError: null,
        reconnectAttempt: 0,
        aiDegradedUntil: 0,
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao reconectar o motor de áudio.';
      this.updateStatus({ connectionState: 'error', lastError: msg });
      return false;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(muted ? 0 : 0.045, this.ctx.currentTime, 0.08);
    }
    if (this.pressAmbienceGain && this.ctx) {
      const target = muted
        ? 0
        : this.pressAmbienceRoom === 'press'
          ? 0.075
          : this.pressAmbienceRoom === 'board'
            ? 0.025
            : 0;
      this.pressAmbienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    if (this.travelAmbienceGain && this.ctx) {
      const target = muted
        ? 0
        : this.travelAmbienceMode === 'airplane'
          ? 0.09
          : this.travelAmbienceMode === 'bus'
            ? 0.08
            : this.travelAmbienceMode === 'tunnel'
              ? 0.085
              : 0;
      this.travelAmbienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    if (this.activeAnthemAudio) {
      this.activeAnthemAudio.muted = muted;
      if (muted) this.activeAnthemAudio.pause();
    }
    if (this.activeNarrationAudio) {
      this.activeNarrationAudio.muted = muted;
      if (muted) {
        this.activeNarrationAudio.pause();
      }
    }
    if (muted) {
      this.stopTrophyFanfare();
      if (this.trophyNarrationTimer) {
        clearTimeout(this.trophyNarrationTimer);
        this.trophyNarrationTimer = null;
      }
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      this.clearSpeechWatchdog();
      this.updateStatus({ narrationSpeaking: false, narrationText: '' });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isChanting(): boolean {
    if (this.activeAnthemAudio && !this.activeAnthemAudio.paused && !this.activeAnthemAudio.ended) {
      return true;
    }
    return performance.now() < this.chantActiveUntil;
  }

  public getChantBeatPhase(): number {
    if (!this.isChanting()) return 0;
    const elapsedSec = (performance.now() - this.chantStartAt) / 1000;
    const beatsPerSec = this.chantBpm / 60;
    return (elapsedSec * beatsPerSec) % 1;
  }

  public stopAnthem() {
    this.anthemToken++;
    this.clearStreamTimers();
    this.clearAnthemProgressTimer();
    this.activeStreamSpec = null;
    this.streamRetryCount = 0;
    if (this.synthSessionGain) {
      try {
        if (this.ctx) {
          this.synthSessionGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.synthSessionGain.gain.setValueAtTime(0, this.ctx.currentTime);
        }
        this.synthSessionGain.disconnect();
      } catch {
        // ignore synth cleanup issues
      }
      this.synthSessionGain = null;
    }
    if (this.activeAnthemAudio) {
      try {
        this.activeAnthemAudio.pause();
        this.activeAnthemAudio.removeAttribute('src');
        this.activeAnthemAudio.load();
      } catch {
        // ignore audio cleanup issues
      }
      this.activeAnthemAudio = null;
    }
    this.chantActiveUntil = 0;
    if (this.anthemPlayback.status !== 'idle') {
      this.updateAnthemPlayback({ ...IDLE_ANTHEM_PLAYBACK });
    }
  }

  /**
   * Called when a 3D viewport unmounts during screen transitions or component reloads.
   * Gently ducks ambient crowd noise after a short grace period (allowing instant HMR/remount
   * recovery without audio clicks) while NEVER interrupting ongoing AI narration or voice speech.
   */
  public onViewportTransition() {
    this.crowdDesired = false;
    if (this.crowdFadeTimer) {
      clearTimeout(this.crowdFadeTimer);
    }
    this.crowdFadeTimer = setTimeout(() => {
      this.crowdFadeTimer = null;
      if (!this.crowdDesired && this.crowdGain && this.ctx && this.ctx.state === 'running') {
        try {
          this.crowdGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.25);
        } catch {
          // ignore
        }
      }
    }, 450);
  }

  public setNarrationRate(scale: number) {
    this.voiceRateScale = Math.max(0.8, Math.min(1.4, scale));
    if (this.activeNarrationAudio) {
      this.activeNarrationAudio.playbackRate = this.voiceRateScale;
    }
  }

  public getNarrationRate(): number {
    return this.voiceRateScale;
  }

  public setPreferredVoiceUri(uri: string | null) {
    this.preferredVoiceUri = uri;
  }

  private getActiveLanguageMeta(): { code: string; bcp47: string; prefix: string } {
    let code = 'pt';
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('fsm_br_language') : null;
      if (stored === 'en' || stored === 'es' || stored === 'fr' || stored === 'it' || stored === 'de' || stored === 'pt') {
        code = stored;
      }
    } catch {
      // ignore
    }
    const map: Record<string, { code: string; bcp47: string; prefix: string }> = {
      pt: { code: 'pt', bcp47: 'pt-BR', prefix: 'pt' },
      en: { code: 'en', bcp47: 'en-US', prefix: 'en' },
      es: { code: 'es', bcp47: 'es-ES', prefix: 'es' },
      fr: { code: 'fr', bcp47: 'fr-FR', prefix: 'fr' },
      it: { code: 'it', bcp47: 'it-IT', prefix: 'it' },
      de: { code: 'de', bcp47: 'de-DE', prefix: 'de' },
    };
    return map[code] ?? map.pt;
  }

  public getAvailablePtVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const voices = window.speechSynthesis.getVoices();
    const { prefix } = this.getActiveLanguageMeta();
    const matched = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matched.length > 0) return matched;
    const pt = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
    return pt.length > 0 ? pt : voices.slice(0, 8);
  }

  public stopNarration() {
    this.narrationToken++;
    if (this.trophyNarrationTimer) {
      clearTimeout(this.trophyNarrationTimer);
      this.trophyNarrationTimer = null;
    }
    if (this.activeNarrationAudio) {
      try {
        this.activeNarrationAudio.pause();
        this.activeNarrationAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.activeNarrationAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.clearSpeechWatchdog();
    this.updateStatus({ narrationSpeaking: false, narrationText: '' });
  }

  private getSfxDest(ctx: AudioContext): AudioNode {
    if (!this.masterSfxGain) {
      this.masterSfxGain = ctx.createGain();
      this.masterSfxGain.gain.value = this.muted ? 0 : this.mixer.effectsVolume;
      this.masterSfxGain.connect(ctx.destination);
    }
    return this.masterSfxGain;
  }

  private getAnthemDest(ctx: AudioContext): AudioNode {
    if (!this.masterAnthemGain) {
      this.masterAnthemGain = ctx.createGain();
      this.masterAnthemGain.gain.value =
        this.muted || !this.mixer.anthemsEnabled ? 0 : this.mixer.anthemVolume;

      this.anthemEqFilter = ctx.createBiquadFilter();
      this.anthemDelayNode = ctx.createDelay(0.6);
      this.anthemDelayFeedback = ctx.createGain();
      this.anthemDelayWet = ctx.createGain();

      this.masterAnthemGain.connect(this.anthemEqFilter);
      // Dry path
      this.anthemEqFilter.connect(ctx.destination);
      // Wet stadium echo path
      this.anthemEqFilter.connect(this.anthemDelayNode);
      this.anthemDelayNode.connect(this.anthemDelayFeedback);
      this.anthemDelayFeedback.connect(this.anthemDelayNode);
      this.anthemDelayNode.connect(this.anthemDelayWet);
      this.anthemDelayWet.connect(ctx.destination);

      this.applyAcousticPresetToBus(this.mixer.stadiumAcousticPreset);
    }
    return this.masterAnthemGain;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterSfxGain = null;
      this.masterAnthemGain = null;
      this.anthemEqFilter = null;
      this.anthemDelayNode = null;
      this.anthemDelayFeedback = null;
      this.anthemDelayWet = null;
      this.crowdGain = null;
      this.crowdFilter = null;
      this.crowdSource = null;
      this.crowdStarted = false;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.ctx.addEventListener('statechange', () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'running') {
          if (this.status.connectionState === 'reconnecting') {
            this.updateStatus({ connectionState: 'ready', reconnectAttempt: 0 });
          }
        } else if (this.ctx.state === 'suspended' && !this.muted && this.crowdDesired) {
          this.ctx.resume().catch(() => {});
        } else if (this.ctx.state === 'closed') {
          this.crowdStarted = false;
          this.masterSfxGain = null;
          this.masterAnthemGain = null;
          this.anthemEqFilter = null;
          this.anthemDelayNode = null;
          this.anthemDelayFeedback = null;
          this.anthemDelayWet = null;
          this.crowdGain = null;
          this.crowdFilter = null;
          this.crowdSource = null;
          this.pressAmbienceGain = null;
          this.pressAmbienceNodes = [];
          this.pressAmbienceRoom = null;
          this.travelAmbienceGain = null;
          this.travelAmbienceNodes = [];
          this.travelAmbienceMode = null;
        }
      });
      this.updateStatus({ connectionState: 'ready' });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startCrowdAmbience() {
    this.crowdDesired = true;
    if (this.crowdFadeTimer) {
      clearTimeout(this.crowdFadeTimer);
      this.crowdFadeTimer = null;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.crowdStarted && this.crowdGain) {
      try {
        this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, ctx.currentTime, 0.18);
      } catch {
        // ignore
      }
      return;
    }

    this.crowdStarted = true;

    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.032 * white) / 1.032;
      const swell = 0.8 + 0.2 * Math.sin((i / ctx.sampleRate) * 1.4);
      data[i] = lastOut * 2.6 * swell;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.045;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getSfxDest(ctx));
    noise.start();
    this.crowdSource = noise;
    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  public setCrowdPressureLevel(level: number) {
    if (this.muted || !this.crowdDesired || !this.ctx || !this.crowdGain || !this.crowdFilter) {
      return;
    }
    if (this.isChanting()) return;
    const clamped = Math.max(0, Math.min(1, level));
    const targetGain = 0.045 + clamped * 0.05;
    const targetFreq = 540 + clamped * 320;
    try {
      this.crowdGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.35);
      this.crowdFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.35);
    } catch {
      // ignore scheduling edge cases during suspend/close
    }
  }

  private async fetchJsonWithRetry<T>(
    url: string,
    init: RequestInit,
    delaysMs: number[],
    timeoutMs = 13000
  ): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
    let lastErr = 'Falha na comunicação com o servidor.';

    for (let attempt = 0; attempt <= delaysMs.length; attempt++) {
      if (attempt > 0) {
        const waitMs = delaysMs[attempt - 1] + Math.round(Math.random() * 180);
        this.updateStatus({
          connectionState: 'reconnecting',
          reconnectAttempt: attempt,
        });
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        clearTimeout(timer);

        let parsed: T | null = null;
        try {
          parsed = (await res.json()) as T;
        } catch {
          parsed = null;
        }

        if (res.ok) {
          this.updateStatus({
            connectionState: 'ready',
            reconnectAttempt: 0,
            lastError: null,
          });
          return { ok: true, status: res.status, data: parsed };
        }

        const errMsg =
          (parsed as { error?: string } | null)?.error || `Erro HTTP ${res.status}`;
        lastErr = errMsg;

        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable || attempt === delaysMs.length) {
          return { ok: false, status: res.status, data: parsed, error: errMsg };
        }
      } catch (err) {
        clearTimeout(timer);
        lastErr =
          err instanceof Error && err.name === 'AbortError'
            ? 'Tempo limite esgotado ao conectar com a narração IA.'
            : err instanceof Error
            ? err.message
            : 'Falha de rede ao conectar com o servidor.';
        if (attempt === delaysMs.length) {
          return { ok: false, status: 0, data: null, error: lastErr };
        }
      }
    }

    return { ok: false, status: 0, data: null, error: lastErr };
  }

  /**
   * Persistent AI Match Narration executor inside audioSynth.
   * Survives screen transitions and component unmounts/reloads, automatically retries
   * transient errors with backoff, uses circuit-breaker cooldowns, and guarantees
   * continuous Portuguese speech playback via fallback TTS when needed.
   */
  public async narrateWithAi(
    req: AiNarrationRequest,
    onResolvedLine?: (result: AiNarrationResponse) => void
  ): Promise<AiNarrationResponse> {
    const now = Date.now();
    const speechEnabled = req.speechEnabled !== false;
    const highEnergy = Boolean(req.highEnergy);

    // If AI endpoint is inside temporary cooldown or browser is offline, use local voice cleanly
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || now < this.status.aiDegradedUntil) {
      if (speechEnabled && req.fallbackText) {
        this.speakPtBr(req.fallbackText, highEnergy);
      }
      const fallbackRes: AiNarrationResponse = {
        text: req.fallbackText,
        isAi: false,
        error: isOffline
          ? 'Sem conexão com a internet. Usando voz local até reconectar.'
          : 'Reconexão automática da narração IA em andamento; voz local ativa.',
      };
      onResolvedLine?.(fallbackRes);
      return fallbackRes;
    }

    this.pendingNarrationCount++;
    this.updateStatus({ pendingNarrationCount: this.pendingNarrationCount });

    try {
      const result = await this.fetchJsonWithRetry<AiNarrationResponse>(
        '/api/commentary/narrate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: req.eventType,
            minute: req.minute,
            broadcastStyle: req.broadcastStyle,
            clubName: req.clubName,
            opponentName: req.opponentName,
            playerName: req.playerName,
            playerInName: req.playerInName,
            stadiumName: req.stadiumName,
            homeScore: req.homeScore ?? 0,
            awayScore: req.awayScore ?? 0,
            chantTitle: req.chantTitle,
            withAudio: req.withAudio,
            language: this.getActiveLanguageMeta().code,
          }),
        },
        AI_RETRY_DELAYS_MS,
        14000
      );

      if (!result.ok || !result.data?.text) {
        this.consecutiveAiFailures++;
        const degradedUntil =
          this.consecutiveAiFailures >= 3 ? Date.now() + AI_DEGRADED_COOLDOWN_MS : 0;
        const msg = result.error || 'Serviço de narração IA temporariamente indisponível.';
        this.updateStatus({
          connectionState: 'degraded',
          lastError: msg,
          reconnectAttempt: 0,
          aiDegradedUntil: degradedUntil,
        });

        if (speechEnabled && req.fallbackText) {
          this.speakPtBr(req.fallbackText, highEnergy);
        }

        const errResult: AiNarrationResponse = {
          text: req.fallbackText,
          isAi: false,
          error: msg,
        };
        onResolvedLine?.(errResult);
        return errResult;
      }

      this.consecutiveAiFailures = 0;
      this.updateStatus({
        connectionState: 'ready',
        lastError: null,
        reconnectAttempt: 0,
        aiDegradedUntil: 0,
      });

      const resolved: AiNarrationResponse = {
        text: result.data.text,
        audioBase64: result.data.audioBase64 ?? null,
        mimeType: result.data.mimeType ?? null,
        isAi: true,
      };
      onResolvedLine?.(resolved);

      if (speechEnabled && !this.muted && this.mixer.narrationVolume > 0.01 && resolved.text) {
        if (this.mixer.neverOverlapAudio && this.isChanting()) {
          // Anthem / chant is active — keep text commentary on screen without overlapping voices
          return resolved;
        }
        if (resolved.audioBase64) {
          await this.playNarrationWav(
            resolved.audioBase64,
            resolved.mimeType || 'audio/wav',
            resolved.text,
            highEnergy
          );
        } else {
          this.speakPtBr(resolved.text, highEnergy);
        }
      }

      return resolved;
    } finally {
      this.pendingNarrationCount = Math.max(0, this.pendingNarrationCount - 1);
      this.updateStatus({ pendingNarrationCount: this.pendingNarrationCount });
    }
  }

  public async playNarrationWav(
    base64: string,
    mimeType: string,
    text: string,
    interrupt = false
  ): Promise<boolean> {
    if (this.muted || this.mixer.narrationVolume <= 0.01 || typeof Audio === 'undefined') return false;
    if (this.mixer.neverOverlapAudio && this.isChanting()) {
      return false;
    }

    if (!interrupt && this.activeNarrationAudio && !this.activeNarrationAudio.paused) {
      return true;
    }

    const token = ++this.narrationToken;
    if (this.activeNarrationAudio) {
      try {
        this.activeNarrationAudio.pause();
        this.activeNarrationAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.activeNarrationAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.clearSpeechWatchdog();

    try {
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      audio.volume = Math.max(0, Math.min(1, this.mixer.narrationVolume));
      audio.playbackRate = this.voiceRateScale;
      audio.muted = this.muted;
      this.activeNarrationAudio = audio;
      this.lastNarrationSpokenAt = Date.now();
      this.updateStatus({ narrationSpeaking: true, narrationText: text });

      audio.onended = () => {
        if (this.activeNarrationAudio === audio) {
          this.activeNarrationAudio = null;
          this.updateStatus({ narrationSpeaking: false, narrationText: '' });
        }
      };
      audio.onerror = () => {
        if (this.activeNarrationAudio === audio) {
          this.activeNarrationAudio = null;
          this.speakPtBr(text, interrupt);
        }
      };

      await audio.play();
      if (token !== this.narrationToken) return false;
      return true;
    } catch {
      if (this.activeNarrationAudio) {
        this.activeNarrationAudio = null;
      }
      this.speakPtBr(text, interrupt);
      return false;
    }
  }

  public speakPtBr(text: string, highEnergy = false, bypassChantCheck = false) {
    if (
      this.muted ||
      this.mixer.narrationVolume <= 0.01 ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    if (!bypassChantCheck && this.mixer.neverOverlapAudio && this.isChanting()) {
      return;
    }
    try {
      const synth = window.speechSynthesis;
      if (highEnergy) {
        synth.cancel();
      } else if (synth.speaking && !synth.paused) {
        return;
      } else if (Date.now() - this.lastNarrationSpokenAt < 900) {
        return;
      }

      if (synth.paused) {
        synth.resume();
      }

      this.lastNarrationSpokenAt = Date.now();
      const langMeta = this.getActiveLanguageMeta();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langMeta.bcp47;
      utter.rate = (highEnergy ? 1.24 : 1.08) * this.voiceRateScale;
      utter.pitch = highEnergy ? 1.2 : 1.03;
      utter.volume = Math.max(0, Math.min(1, this.mixer.narrationVolume));

      const voices = synth.getVoices();
      const chosenVoice =
        (this.preferredVoiceUri && voices.find((v) => v.voiceURI === this.preferredVoiceUri)) ||
        voices.find(
          (v) =>
            v.lang.toLowerCase() === langMeta.bcp47.toLowerCase() &&
            /google|microsoft|natural|daniel|ricardo|antonio|francisca|thalita/i.test(v.name)
        ) ||
        voices.find((v) => v.lang.toLowerCase().includes(langMeta.bcp47.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langMeta.prefix));
      if (chosenVoice) utter.voice = chosenVoice;

      utter.onstart = () => {
        this.startSpeechWatchdog();
        this.updateStatus({ narrationSpeaking: true, narrationText: text });
      };
      utter.onend = () => {
        this.clearSpeechWatchdog();
        this.updateStatus({ narrationSpeaking: false, narrationText: '' });
      };
      utter.onerror = () => {
        this.clearSpeechWatchdog();
        this.updateStatus({ narrationSpeaking: false, narrationText: '' });
      };

      synth.speak(utter);
      this.startSpeechWatchdog();
    } catch {
      this.clearSpeechWatchdog();
      this.updateStatus({ narrationSpeaking: false, narrationText: '' });
    }
  }

  private attachAudioStreamHandlers(audio: HTMLAudioElement, spec: ActiveStreamSpec) {
    const resetStallWatch = () => {
      if (this.streamStallTimer) clearTimeout(this.streamStallTimer);
      this.streamStallTimer = setTimeout(() => {
        if (
          this.activeAnthemAudio === audio &&
          spec.token === this.anthemToken &&
          !audio.paused &&
          !audio.ended
        ) {
          spec.lastPositionSec = audio.currentTime || spec.lastPositionSec;
          this.attemptStreamReconnect(spec);
        }
      }, 6500);
    };

    audio.addEventListener('timeupdate', () => {
      if (this.activeAnthemAudio === audio) {
        spec.lastPositionSec = audio.currentTime || 0;
        if (this.streamRetryCount > 0) {
          this.streamRetryCount = 0;
          this.updateStatus({ connectionState: 'ready', reconnectAttempt: 0, lastError: null });
        }
        resetStallWatch();
      }
    });

    audio.addEventListener('ended', () => {
      if (this.activeAnthemAudio === audio) {
        this.clearStreamTimers();
        this.clearAnthemProgressTimer();
        this.activeStreamSpec = null;
        this.chantActiveUntil = 0;
        this.activeAnthemAudio = null;
        this.updateAnthemPlayback({ status: 'idle', currentTimeSec: 0 });
      }
    });

    const handleStreamInterrupt = () => {
      if (this.activeAnthemAudio === audio && spec.token === this.anthemToken && !this.muted) {
        spec.lastPositionSec = audio.currentTime || spec.lastPositionSec;
        this.attemptStreamReconnect(spec);
      }
    };

    audio.addEventListener('error', handleStreamInterrupt);
    audio.addEventListener('stalled', handleStreamInterrupt);
  }

  private attemptStreamReconnect(spec: ActiveStreamSpec) {
    if (spec.token !== this.anthemToken || this.muted) return;
    if (this.streamRetryTimer) return;

    if (this.streamRetryCount >= STREAM_RETRY_DELAYS_MS.length) {
      this.clearStreamTimers();
      this.activeStreamSpec = null;
      this.activeAnthemAudio = null;
      this.updateStatus({
        connectionState: 'degraded',
        reconnectAttempt: 0,
        lastError: 'Falha no streaming de áudio; usando percussão de estádio local.',
      });
      this.playTorcidaOrganizadaChant({ bpm: spec.bpm, drumStyle: 'bumbo_pesado' });
      return;
    }

    const delayMs = STREAM_RETRY_DELAYS_MS[this.streamRetryCount];
    this.streamRetryCount++;
    this.updateStatus({
      connectionState: 'reconnecting',
      reconnectAttempt: this.streamRetryCount,
      lastError: `Reconectando transmissão de áudio (${this.streamRetryCount}/${STREAM_RETRY_DELAYS_MS.length})...`,
    });

    if (this.activeAnthemAudio) {
      try {
        this.activeAnthemAudio.pause();
        this.activeAnthemAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.activeAnthemAudio = null;
    }

    this.streamRetryTimer = setTimeout(async () => {
      this.streamRetryTimer = null;
      if (spec.token !== this.anthemToken || this.muted) return;

      const sep = spec.streamUrl.includes('?') ? '&' : '?';
      const retryUrl = `${spec.streamUrl}${sep}_r=${this.streamRetryCount}_${Date.now()}`;
      const audio = new Audio(retryUrl);
      audio.volume = spec.volume;
      audio.muted = this.muted;
      this.activeAnthemAudio = audio;
      this.attachAudioStreamHandlers(audio, spec);

      if (spec.lastPositionSec > 1) {
        audio.addEventListener(
          'loadedmetadata',
          () => {
            try {
              if (Number.isFinite(audio.duration) && spec.lastPositionSec < audio.duration - 1) {
                audio.currentTime = spec.lastPositionSec;
              }
            } catch {
              // ignore seek errors on unseekable stream
            }
          },
          { once: true }
        );
      }

      try {
        await audio.play();
        if (spec.token !== this.anthemToken) return;
        this.updateStatus({ connectionState: 'ready', reconnectAttempt: 0, lastError: null });
      } catch {
        this.attemptStreamReconnect(spec);
      }
    }, delayMs);
  }

  public async playRealAnthem(options: {
    audioKey?: string;
    query?: string;
    melodyHz: number[];
    bpm?: number;
    fallbackNational?: boolean;
    volume?: number;
    preferSynth?: boolean;
    meta?: {
      title?: string;
      subtitle?: string;
      clubId?: string | null;
      lyrics?: string[];
    };
  }): Promise<'real' | 'synth' | 'muted'> {
    this.stopAnthem();
    if (
      this.muted ||
      !this.mixer.anthemsEnabled ||
      this.mixer.anthemVolume <= 0.01 ||
      typeof Audio === 'undefined'
    ) {
      return 'muted';
    }
    if (this.mixer.neverOverlapAudio) {
      this.stopNarration();
    }

    const token = this.anthemToken;
    const bpm = options.bpm ?? 120;
    this.chantBpm = bpm;
    this.chantStartAt = performance.now();
    this.lastAnthemRequest = { ...options };

    const metaTitle = options.meta?.title ?? options.query ?? 'Hino Oficial';
    const metaSubtitle = options.meta?.subtitle ?? '';
    const metaClubId = options.meta?.clubId ?? null;
    const metaLyrics = options.meta?.lyrics ?? [];

    this.updateAnthemPlayback({
      status: 'loading',
      source: options.preferSynth ? 'synth' : 'real',
      title: metaTitle,
      subtitle: metaSubtitle,
      clubId: metaClubId,
      audioKey: options.audioKey ?? null,
      lyrics: metaLyrics,
      bpm,
      currentTimeSec: 0,
      durationSec: 0,
      error: null,
    });

    if (options.preferSynth) {
      if (options.melodyHz && options.melodyHz.length > 0) {
        const res = await this.playSynthesizedAnthem(options.melodyHz, bpm, {
          keepMeta: true,
        });
        this.updateAnthemPlayback({
          status: res.status === 'synth' ? 'playing' : 'idle',
          source: 'synth',
          title: metaTitle,
          subtitle: metaSubtitle,
          clubId: metaClubId,
          audioKey: options.audioKey ?? null,
          lyrics: metaLyrics,
          bpm,
          currentTimeSec: 0,
          durationSec: Math.round(res.durationMs / 1000),
          error: null,
        });
        if (res.status === 'synth') this.startAnthemProgressTimer();
      } else {
        this.playTorcidaOrganizadaChant({ bpm, drumStyle: 'charanga' });
        this.updateAnthemPlayback({
          status: 'playing',
          source: 'synth',
          title: metaTitle,
          subtitle: metaSubtitle,
          clubId: metaClubId,
          bpm,
          durationSec: 12,
        });
        this.startAnthemProgressTimer();
      }
      return 'synth';
    }

    const params = new URLSearchParams();
    if (options.audioKey) params.set('key', options.audioKey);
    if (options.query) params.set('q', options.query);
    if (options.fallbackNational) params.set('fallbackNational', '1');

    // Verify real recording with automatic retry on transient failures
    const infoResult = await this.fetchJsonWithRetry<{ url?: string | null }>(
      `/api/media/anthem-audio?${params.toString()}&mode=info`,
      { method: 'GET' },
      [350, 900],
      8000
    );

    if (token !== this.anthemToken) return 'muted';

    if (infoResult.ok && (infoResult.data?.url || options.fallbackNational)) {
      const streamUrl = `/api/media/anthem-audio?${params.toString()}`;
      const targetVol =
        options.volume !== undefined
          ? Math.min(options.volume, this.mixer.anthemVolume)
          : this.mixer.anthemVolume;
      const spec: ActiveStreamSpec = {
        streamUrl,
        volume: targetVol,
        bpm,
        token,
        lastPositionSec: 0,
      };
      this.activeStreamSpec = spec;
      this.streamRetryCount = 0;

      const audio = new Audio(streamUrl);
      audio.volume = spec.volume;
      audio.muted = this.muted;
      audio.addEventListener('loadedmetadata', () => {
        if (this.activeAnthemAudio === audio && Number.isFinite(audio.duration)) {
          this.updateAnthemPlayback({ durationSec: audio.duration });
        }
      });
      this.activeAnthemAudio = audio;
      this.chantActiveUntil = performance.now() + 28000;
      this.attachAudioStreamHandlers(audio, spec);

      try {
        await audio.play();
        if (token !== this.anthemToken) return 'muted';
        const ctx = this.ensureContext();
        if (ctx && this.crowdGain) {
          const now = ctx.currentTime;
          this.crowdGain.gain.cancelScheduledValues(now);
          this.crowdGain.gain.linearRampToValueAtTime(0.065, now + 0.4);
        }
        this.updateAnthemPlayback({
          status: 'playing',
          source: 'real',
          error: null,
        });
        this.startAnthemProgressTimer();
        return 'real';
      } catch (err) {
        const isAutoplayBlocked =
          err instanceof DOMException && err.name === 'NotAllowedError';
        if (isAutoplayBlocked) {
          this.updateAnthemPlayback({
            status: 'paused',
            source: 'real',
            error: 'Clique em Play para liberar o áudio do hino.',
          });
          this.pendingRecoveryAction = () => {
            if (token === this.anthemToken && this.activeAnthemAudio === audio && !this.muted) {
              audio
                .play()
                .then(() => {
                  this.updateAnthemPlayback({ status: 'playing', error: null });
                  this.startAnthemProgressTimer();
                })
                .catch(() => {});
            }
          };
          return 'real';
        }
        this.attemptStreamReconnect(spec);
        return 'real';
      }
    }

    if (token !== this.anthemToken) return 'muted';
    if (options.melodyHz && options.melodyHz.length > 0) {
      const res = await this.playSynthesizedAnthem(options.melodyHz, bpm, {
        keepMeta: true,
      });
      this.updateAnthemPlayback({
        status: res.status === 'synth' ? 'playing' : 'idle',
        source: 'synth',
        title: metaTitle,
        subtitle: metaSubtitle,
        clubId: metaClubId,
        audioKey: options.audioKey ?? null,
        lyrics: metaLyrics,
        bpm,
        currentTimeSec: 0,
        durationSec: Math.round(res.durationMs / 1000),
        error: null,
      });
      if (res.status === 'synth') this.startAnthemProgressTimer();
    } else {
      this.playTorcidaOrganizadaChant({ bpm, drumStyle: 'bumbo_pesado' });
      this.updateAnthemPlayback({
        status: 'playing',
        source: 'synth',
        title: metaTitle,
        subtitle: metaSubtitle,
        clubId: metaClubId,
        bpm,
        durationSec: 12,
      });
      this.startAnthemProgressTimer();
    }
    return 'synth';
  }

  public async playTorcidaSong(options: {
    audioKey?: string;
    title: string;
    bpm?: number;
    drumStyle?: ChantDrumStyle;
    durationSec?: number;
    motif?: ChantMotif;
    energy?: 'normal' | 'pressure' | 'goal';
    skipStopNarration?: boolean;
  }): Promise<'real' | 'synth' | 'muted'> {
    this.stopAnthem();
    if (this.muted || !this.mixer.anthemsEnabled || this.mixer.anthemVolume <= 0.01) {
      return 'muted';
    }
    if (this.mixer.neverOverlapAudio && !options.skipStopNarration) {
      this.stopNarration();
    }

    const lowerKey = options.audioKey?.toLowerCase() ?? '';
    const lowerTitle = options.title.toLowerCase();
    const resolvedMotif: ChantMotif | undefined =
      options.motif ??
      (lowerKey.includes('poropopo') || lowerTitle.includes('poropop')
        ? 'poropopo'
        : options.energy === 'goal'
        ? 'ole_gol'
        : options.energy === 'pressure'
        ? 'caldeirao'
        : undefined);

    if (options.audioKey) {
      return this.playRealAnthem({
        audioKey: options.audioKey,
        query: options.title,
        melodyHz: [261.63, 329.63, 392.0],
        bpm: options.bpm ?? 128,
        fallbackNational: false,
        volume: this.mixer.anthemVolume,
      });
    }

    this.playTorcidaOrganizadaChant({
      bpm: options.bpm ?? (options.energy === 'goal' ? 134 : 128),
      drumStyle: options.drumStyle ?? 'samba_enredo',
      durationSec: options.durationSec ?? (options.energy === 'goal' ? 8.6 : 7.8),
      motif: resolvedMotif,
      energy: options.energy ?? 'normal',
      skipStopNarration: options.skipStopNarration,
    });
    return 'synth';
  }

  public async playAnthemNarrationWav(options: {
    audioBase64: string;
    mimeType: string;
    mode: 'narracao' | 'rap';
    bpm?: number;
  }): Promise<boolean> {
    this.stopAnthem();
    if (
      this.muted ||
      !this.mixer.anthemsEnabled ||
      this.mixer.anthemVolume <= 0.01 ||
      typeof Audio === 'undefined'
    ) {
      return false;
    }
    if (this.mixer.neverOverlapAudio) {
      this.stopNarration();
    }

    const token = this.anthemToken;
    const bpm = options.bpm ?? (options.mode === 'rap' ? 94 : 120);
    this.chantBpm = bpm;
    this.chantStartAt = performance.now();

    const audio = new Audio(`data:${options.mimeType};base64,${options.audioBase64}`);
    audio.volume = Math.max(0, Math.min(1, this.mixer.anthemVolume));
    audio.muted = this.muted;
    this.activeAnthemAudio = audio;
    this.chantActiveUntil = performance.now() + 24000;

    audio.addEventListener('ended', () => {
      if (this.activeAnthemAudio === audio) {
        this.chantActiveUntil = 0;
        this.activeAnthemAudio = null;
      }
    });

    try {
      await audio.play();
      if (token !== this.anthemToken) return false;

      const ctx = this.ensureContext();
      if (ctx) {
        const now = ctx.currentTime;
        if (this.crowdGain) {
          this.crowdGain.gain.cancelScheduledValues(now);
          this.crowdGain.gain.linearRampToValueAtTime(
            options.mode === 'narracao' ? 0.08 : 0.055,
            now + 0.3
          );
        }

        if (options.mode === 'rap') {
          const totalSec = Math.min(
            22,
            Number.isFinite(audio.duration) && audio.duration > 1 ? audio.duration : 14
          );
          const stepSec = 60 / bpm / 2;
          const steps = Math.floor(totalSec / stepSec);
          for (let s = 0; s < steps; s++) {
            const t = now + s * stepSec;
            const barStep = s % 8;
            if (barStep === 0 || barStep === 3 || barStep === 5) {
              const kick = ctx.createOscillator();
              const kGain = ctx.createGain();
              kick.type = 'sine';
              kick.frequency.setValueAtTime(108, t);
              kick.frequency.exponentialRampToValueAtTime(38, t + 0.16);
              kGain.gain.setValueAtTime(0.18, t);
              kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
              kick.connect(kGain);
              kGain.connect(this.getAnthemDest(ctx));
              kick.start(t);
              kick.stop(t + 0.19);
            }
            if (barStep === 2 || barStep === 6) {
              const len = Math.floor(ctx.sampleRate * 0.07);
              const buf = ctx.createBuffer(1, len, ctx.sampleRate);
              const ch = buf.getChannelData(0);
              for (let i = 0; i < len; i++) {
                ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
              }
              const src = ctx.createBufferSource();
              src.buffer = buf;
              const bp = ctx.createBiquadFilter();
              bp.type = 'bandpass';
              bp.frequency.value = 1600;
              const nGain = ctx.createGain();
              nGain.gain.setValueAtTime(0.08, t);
              src.connect(bp);
              bp.connect(nGain);
              nGain.connect(this.getAnthemDest(ctx));
              src.start(t);
            }
          }
        }
      }
      return true;
    } catch (err) {
      if (this.activeAnthemAudio === audio) {
        this.activeAnthemAudio = null;
      }
      this.updateStatus({
        lastError:
          err instanceof Error
            ? `Erro ao reproduzir narração/rap: ${err.message}`
            : 'Erro ao reproduzir áudio da narração.',
      });
      return false;
    }
  }

  public playTorcidaOrganizadaChant(options: {
    bpm?: number;
    drumStyle?: ChantDrumStyle;
    durationSec?: number;
    motif?: ChantMotif;
    energy?: 'normal' | 'pressure' | 'goal';
    skipStopNarration?: boolean;
  }) {
    if (this.muted || !this.mixer.anthemsEnabled || this.mixer.anthemVolume <= 0.01) return;
    if (this.activeAnthemAudio && !this.activeAnthemAudio.paused && !this.activeAnthemAudio.ended) {
      return;
    }
    if (this.mixer.neverOverlapAudio && !options.skipStopNarration) {
      this.stopNarration();
    }

    const energy = options.energy ?? 'normal';
    const bpm = options.bpm ?? (energy === 'goal' ? 134 : energy === 'pressure' ? 130 : 128);
    const style = options.drumStyle ?? 'samba_enredo';
    const totalSec = options.durationSec ?? (energy === 'goal' ? 8.6 : 7.2);
    this.chantBpm = bpm;
    this.chantStartAt = performance.now();
    this.chantActiveUntil = this.chantStartAt + totalSec * 1000;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const peakCrowd = energy === 'goal' ? 0.26 : energy === 'pressure' ? 0.19 : 0.16;
    const tailCrowd = energy === 'goal' ? 0.22 : energy === 'pressure' ? 0.16 : 0.14;
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(peakCrowd, now + 0.35);
      this.crowdGain.gain.setValueAtTime(tailCrowd, now + Math.max(0.5, totalSec - 1.1));
      this.crowdGain.gain.linearRampToValueAtTime(0.045, now + totalSec);
    }
    if (this.crowdFilter) {
      const peakFreq = energy === 'goal' ? 920 : energy === 'pressure' ? 790 : 660;
      this.crowdFilter.frequency.cancelScheduledValues(now);
      this.crowdFilter.frequency.linearRampToValueAtTime(peakFreq, now + 0.4);
      this.crowdFilter.frequency.linearRampToValueAtTime(540, now + totalSec);
    }

    const stepSec = 60 / bpm / 2;
    const steps = Math.floor(totalSec / stepSec);
    const poropopoPattern = [261.63, 293.66, 329.63, 392.0, 0, 392.0, 329.63, 293.66];
    const oleGolPattern = [392.0, 0, 493.88, 587.33, 0, 523.25, 493.88, 392.0];
    const caldeiraoPattern = [196.0, 0, 220.0, 0, 233.08, 261.63, 293.66, 0];
    const vamoVirarPattern = [220.0, 261.63, 293.66, 329.63, 349.23, 329.63, 293.66, 440.0];
    const energyGainMul = energy === 'goal' ? 1.24 : energy === 'pressure' ? 1.1 : 1.0;

    for (let s = 0; s < steps; s++) {
      const t = now + s * stepSec;
      const barStep = s % 8;
      const barIndex = Math.floor(s / 8);

      const isSurdoHit =
        options.motif === 'caldeirao'
          ? barStep === 0 || barStep === 1 || barStep === 4 || barStep === 5 || barStep === 6
          : style === 'bumbo_pesado'
          ? barStep === 0 || barStep === 2 || barStep === 4 || barStep === 5 || barStep === 6
          : style === 'charanga'
          ? barStep === 0 || barStep === 3 || barStep === 4 || barStep === 6
          : barStep === 0 || barStep === 4 || barStep === 6;

      if (isSurdoHit) {
        const surdo = ctx.createOscillator();
        const sGain = ctx.createGain();
        surdo.type = 'sine';
        const baseHz =
          options.motif === 'caldeirao' ? 78 : style === 'bumbo_pesado' ? 84 : 96;
        surdo.frequency.setValueAtTime(barStep === 0 ? baseHz + 12 : baseHz, t);
        surdo.frequency.exponentialRampToValueAtTime(36, t + 0.2);
        sGain.gain.setValueAtTime(Math.min(0.32, (barStep === 0 ? 0.22 : 0.16) * energyGainMul), t);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        surdo.connect(sGain);
        sGain.connect(this.getAnthemDest(ctx));
        surdo.start(t);
        surdo.stop(t + 0.23);
      }

      const isClapOrSnare =
        options.motif === 'ole_gol'
          ? barStep === 1 || barStep === 2 || barStep === 4 || barStep === 5 || barStep === 7
          : options.motif === 'vamo_virar'
          ? barStep === 2 || barStep === 3 || barStep === 6 || barStep === 7
          : style === 'batucada_norte'
          ? barStep % 2 === 1 || barStep === 2
          : style === 'samba_enredo'
          ? barStep === 1 || barStep === 3 || barStep === 5 || barStep === 7
          : barStep === 2 || barStep === 6;

      if (isClapOrSnare) {
        const len = Math.floor(ctx.sampleRate * 0.065);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value =
          options.motif === 'ole_gol' ? 2100 : style === 'charanga' ? 1900 : 1450;
        bp.Q.value = 0.85;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.075 * energyGainMul, t);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.getAnthemDest(ctx));
        src.start(t);
      }

      if (options.motif) {
        const pattern =
          options.motif === 'ole_gol'
            ? oleGolPattern
            : options.motif === 'caldeirao'
            ? caldeiraoPattern
            : options.motif === 'vamo_virar'
            ? vamoVirarPattern
            : poropopoPattern;
        const rawHz = pattern[barStep];
        if (rawHz > 0) {
          const rise =
            options.motif === 'caldeirao' || options.motif === 'vamo_virar'
              ? 1 + Math.min(0.18, barIndex * 0.03)
              : 1;
          const noteHz = rawHz * rise;
          const horn = ctx.createOscillator();
          const hGain = ctx.createGain();
          horn.type = options.motif === 'caldeirao' ? 'triangle' : 'sawtooth';
          horn.frequency.setValueAtTime(noteHz, t);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(
            options.motif === 'ole_gol' ? 1420 : options.motif === 'caldeirao' ? 760 : 1080,
            t
          );

          const peakH =
            (options.motif === 'ole_gol' ? 0.056 : options.motif === 'vamo_virar' ? 0.048 : 0.044) *
            energyGainMul;
          hGain.gain.setValueAtTime(0.001, t);
          hGain.gain.linearRampToValueAtTime(peakH, t + 0.02);
          hGain.gain.exponentialRampToValueAtTime(
            0.001,
            t + stepSec * (options.motif === 'caldeirao' ? 1.15 : 0.88)
          );
          horn.connect(lp);
          lp.connect(hGain);
          hGain.connect(this.getAnthemDest(ctx));
          horn.start(t);
          horn.stop(t + stepSec * (options.motif === 'caldeirao' ? 1.2 : 0.92));

          // Celebratory brass fifth stab on Ole Gol downbeats
          if (options.motif === 'ole_gol' && (barStep === 0 || barStep === 3)) {
            const stab = ctx.createOscillator();
            const stGain = ctx.createGain();
            stab.type = 'sawtooth';
            stab.frequency.setValueAtTime(noteHz * 1.498, t);
            stGain.gain.setValueAtTime(0.001, t);
            stGain.gain.linearRampToValueAtTime(0.032, t + 0.02);
            stGain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.72);
            stab.connect(lp);
            stGain.connect(this.getAnthemDest(ctx));
            stab.start(t);
            stab.stop(t + stepSec * 0.76);
          }
        }
      }

      if (
        (style === 'batucada_norte' || style === 'samba_enredo' || energy === 'goal') &&
        (barStep === 2 || barStep === 5)
      ) {
        const agogo = ctx.createOscillator();
        const aGain = ctx.createGain();
        agogo.type = 'triangle';
        agogo.frequency.setValueAtTime(barStep === 2 ? 784 : 587.33, t);
        aGain.gain.setValueAtTime(0.032 * energyGainMul, t);
        aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        agogo.connect(aGain);
        aGain.connect(this.getAnthemDest(ctx));
        agogo.start(t);
        agogo.stop(t + 0.09);
      }
    }
  }

  public async playSynthesizedAnthem(
    melodyHz: number[],
    bpm = 116,
    options?: { keepMeta?: boolean }
  ): Promise<{ status: 'synth' | 'muted'; durationMs: number }> {
    const prevMeta = options?.keepMeta ? this.getAnthemPlaybackState() : null;
    this.stopAnthem();
    if (this.muted || !this.mixer.anthemsEnabled || this.mixer.anthemVolume <= 0.01) {
      return { status: 'muted', durationMs: 0 };
    }
    if (this.mixer.neverOverlapAudio) {
      this.stopNarration();
    }

    const ctx = this.ensureContext();
    if (!ctx) return { status: 'muted', durationMs: 0 };
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const notes = melodyHz.length > 0 ? melodyHz : [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
    const safeBpm = Math.max(72, Math.min(160, bpm));
    const beatSec = 60 / safeBpm;
    const sequence = [...notes, ...notes, notes[0]];
    const totalSec = sequence.length * beatSec + 0.65;

    this.chantBpm = safeBpm;
    this.chantStartAt = performance.now();
    this.chantActiveUntil = this.chantStartAt + totalSec * 1000;

    const sessionGain = ctx.createGain();
    sessionGain.gain.setValueAtTime(1.0, ctx.currentTime);
    sessionGain.connect(this.getAnthemDest(ctx));
    this.synthSessionGain = sessionGain;

    const now = ctx.currentTime + 0.02;

    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(0.085, now + 0.35);
      this.crowdGain.gain.setValueAtTime(0.085, now + Math.max(0.5, totalSec - 0.8));
      this.crowdGain.gain.linearRampToValueAtTime(0.035, now + totalSec);
    }

    sequence.forEach((hz, idx) => {
      const t = now + idx * beatSec;
      const isFinalNote = idx === sequence.length - 1;
      const noteDur = isFinalNote ? beatSec * 1.9 : beatSec * 0.88;

      // Brass lead oscillator
      const lead = ctx.createOscillator();
      const leadFilter = ctx.createBiquadFilter();
      const leadGain = ctx.createGain();
      lead.type = 'sawtooth';
      lead.frequency.setValueAtTime(hz, t);
      leadFilter.type = 'lowpass';
      leadFilter.frequency.setValueAtTime(1450, t);
      leadGain.gain.setValueAtTime(0.001, t);
      leadGain.gain.linearRampToValueAtTime(0.09, t + 0.035);
      leadGain.gain.setValueAtTime(0.075, t + Math.max(0.05, noteDur * 0.7));
      leadGain.gain.exponentialRampToValueAtTime(0.001, t + noteDur);
      lead.connect(leadFilter);
      leadFilter.connect(leadGain);
      leadGain.connect(sessionGain);
      lead.start(t);
      lead.stop(t + noteDur + 0.03);

      // Warm organ harmony / octave bass
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(hz * 0.5, t);
      bassGain.gain.setValueAtTime(0.001, t);
      bassGain.gain.linearRampToValueAtTime(0.08, t + 0.04);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t + noteDur);
      bass.connect(bassGain);
      bassGain.connect(sessionGain);
      bass.start(t);
      bass.stop(t + noteDur + 0.03);

      // Ceremonial timpani / marching pulse on downbeats
      if (idx % 2 === 0) {
        const drum = ctx.createOscillator();
        const dGain = ctx.createGain();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(98, t);
        drum.frequency.exponentialRampToValueAtTime(44, t + 0.14);
        dGain.gain.setValueAtTime(0.11, t);
        dGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        drum.connect(dGain);
        dGain.connect(sessionGain);
        drum.start(t);
        drum.stop(t + 0.17);
      }
    });

    if (prevMeta) {
      this.updateAnthemPlayback({
        status: 'playing',
        source: 'synth',
        title: prevMeta.title,
        subtitle: prevMeta.subtitle,
        clubId: prevMeta.clubId,
        audioKey: prevMeta.audioKey,
        lyrics: prevMeta.lyrics,
        bpm: safeBpm,
        currentTimeSec: 0,
        durationSec: totalSec,
        error: null,
      });
    } else {
      this.updateAnthemPlayback({
        status: 'playing',
        source: 'synth',
        title: 'Hino Instrumental',
        subtitle: `${safeBpm} BPM`,
        clubId: null,
        audioKey: null,
        lyrics: [],
        bpm: safeBpm,
        currentTimeSec: 0,
        durationSec: totalSec,
        error: null,
      });
    }
    this.startAnthemProgressTimer();

    return { status: 'synth', durationMs: Math.round(totalSec * 1000) };
  }

  public playClubAnthem(melodyHz: number[], bpm = 124) {
    void this.playSynthesizedAnthem(melodyHz, bpm);
  }

  public playAnthemNotePreview(hz: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getAnthemDest(ctx);

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playKick(power = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 130 + power * 65;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.11);

    gain.gain.setValueAtTime(0.22 + power * 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.14);

    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 950 + power * 600;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.18 + power * 0.16;

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.getSfxDest(ctx));
    noise.start(now);
  }

  public playWhistle(pattern: 'short' | 'kickoff' | 'fulltime' = 'kickoff') {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const blast = (offset: number, duration: number) => {
      const now = ctx.currentTime + offset;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const mainGain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(2820, now);
      osc2.frequency.setValueAtTime(2960, now);

      lfo.frequency.setValueAtTime(36, now);
      lfoGain.gain.setValueAtTime(95, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      mainGain.gain.setValueAtTime(0.001, now);
      mainGain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      mainGain.gain.setValueAtTime(0.1, now + duration - 0.04);
      mainGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(mainGain);
      osc2.connect(mainGain);
      mainGain.connect(this.getSfxDest(ctx));

      lfo.start(now);
      osc1.start(now);
      osc2.start(now);
      lfo.stop(now + duration + 0.02);
      osc1.stop(now + duration + 0.02);
      osc2.stop(now + duration + 0.02);
    };

    if (pattern === 'short') {
      blast(0, 0.24);
    } else if (pattern === 'kickoff') {
      blast(0, 0.45);
    } else {
      blast(0, 0.22);
      blast(0.32, 0.22);
      blast(0.64, 0.65);
    }
  }

  public playCardWhistle() {
    this.playWhistle('short');
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.16;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.18);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playSaveRoar() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(0.15, now + 0.12);
      this.crowdGain.gain.linearRampToValueAtTime(0.035, now + 1.5);
    }
  }

  public playSubChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.05, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.18);
      osc.connect(gain);
      gain.connect(this.getSfxDest(ctx));
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.2);
    });
  }

  public playPostClang() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [340, 690, 1140];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.12 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(this.getSfxDest(ctx));
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  public playGoalRoar() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.chantStartAt = performance.now();
    this.chantActiveUntil = this.chantStartAt + 4500;

    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(0.24, now + 0.25);
      this.crowdGain.gain.setValueAtTime(0.22, now + 2.2);
      this.crowdGain.gain.linearRampToValueAtTime(0.035, now + 4.4);
    }

    const chord = [220, 277.18, 329.63];
    chord.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.getSfxDest(ctx));
      osc.start(now);
      osc.stop(now + 1.55);
    });
  }

  public stopTrophyFanfare() {
    if (this.activeFanfareGain && this.ctx) {
      try {
        this.activeFanfareGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.activeFanfareGain.gain.setValueAtTime(0, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
    const nodes = this.activeFanfareNodes;
    this.activeFanfareNodes = [];
    this.activeFanfareGain = null;
    nodes.forEach((node) => {
      try {
        node.stop?.();
      } catch {
        // ignore
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    });
  }

  public playTrophyLiftFanfare(
    tier: 'mundial' | 'continental' | 'nacional' | 'regional' | 'estadual' = 'nacional'
  ) {
    this.stopTrophyFanfare();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    const fanfareBus = ctx.createGain();
    fanfareBus.gain.setValueAtTime(1.0, now);
    fanfareBus.connect(dest);
    this.activeFanfareGain = fanfareBus;

    // 1. Stadium crowd roar swell
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.linearRampToValueAtTime(0.28, now + 0.35);
      this.crowdGain.gain.setValueAtTime(0.24, now + 2.6);
      this.crowdGain.gain.linearRampToValueAtTime(0.04, now + 4.8);
    }

    // 2. Dual confetti cannon air-pop bursts (launch + apex)
    [0.02, 1.48].forEach((offset, idx) => {
      const t0 = now + offset;
      const noiseLen = Math.floor(ctx.sampleRate * 0.3);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.068));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1350 : 1680, t0);
      bp.Q.value = 0.85;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(idx === 0 ? 0.3 : 0.24, t0);
      nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      noiseSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(fanfareBus);
      noiseSrc.start(t0);
      this.activeFanfareNodes.push(noiseSrc, bp, nGain);
    });

    // 3. Ceremonial snare drum roll crescendo + deep timpani downbeat
    const snareHits = 12;
    for (let s = 0; s < snareHits; s++) {
      const progress = s / (snareHits - 1);
      const tHit = now + s * 0.042;
      const len = Math.floor(ctx.sampleRate * 0.035);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.24));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1100, tHit);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05 + progress * 0.14, tHit);
      g.gain.exponentialRampToValueAtTime(0.001, tHit + 0.034);
      src.connect(hp);
      hp.connect(g);
      g.connect(fanfareBus);
      src.start(tHit);
      this.activeFanfareNodes.push(src, hp, g);
    }

    // Timpani booms at phrase downbeats
    [0.46, 1.48].forEach((offset, idx) => {
      const t0 = now + offset;
      const timp = ctx.createOscillator();
      const tGain = ctx.createGain();
      timp.type = 'sine';
      timp.frequency.setValueAtTime(idx === 0 ? 105 : 122, t0);
      timp.frequency.exponentialRampToValueAtTime(46, t0 + 0.36);
      tGain.gain.setValueAtTime(0.001, t0);
      tGain.gain.linearRampToValueAtTime(0.24, t0 + 0.015);
      tGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      timp.connect(tGain);
      tGain.connect(fanfareBus);
      timp.start(t0);
      timp.stop(t0 + 0.48);
      this.activeFanfareNodes.push(timp, tGain);
    });

    // 4. Official Stadium Brass Fanfare Melody (layered detuned brass choir + horn pad)
    const motifByTier: Record<string, Array<{ freq: number; at: number; dur: number; peak?: boolean }>> = {
      mundial: [
        { freq: 392.0, at: 0.14, dur: 0.16 },
        { freq: 523.25, at: 0.3, dur: 0.16 },
        { freq: 659.25, at: 0.46, dur: 0.32 },
        { freq: 783.99, at: 0.8, dur: 0.22 },
        { freq: 659.25, at: 1.04, dur: 0.2 },
        { freq: 783.99, at: 1.24, dur: 0.22 },
        { freq: 1046.5, at: 1.48, dur: 1.95, peak: true },
      ],
      continental: [
        { freq: 440.0, at: 0.14, dur: 0.16 },
        { freq: 587.33, at: 0.3, dur: 0.16 },
        { freq: 739.99, at: 0.46, dur: 0.32 },
        { freq: 880.0, at: 0.8, dur: 0.22 },
        { freq: 739.99, at: 1.04, dur: 0.2 },
        { freq: 880.0, at: 1.24, dur: 0.22 },
        { freq: 1174.66, at: 1.48, dur: 1.95, peak: true },
      ],
      nacional: [
        { freq: 349.23, at: 0.14, dur: 0.16 },
        { freq: 523.25, at: 0.3, dur: 0.16 },
        { freq: 698.46, at: 0.46, dur: 0.32 },
        { freq: 880.0, at: 0.8, dur: 0.22 },
        { freq: 698.46, at: 1.04, dur: 0.2 },
        { freq: 880.0, at: 1.24, dur: 0.22 },
        { freq: 1046.5, at: 1.48, dur: 1.95, peak: true },
      ],
    };
    const notes = motifByTier[tier] ?? motifByTier.nacional;

    notes.forEach(({ freq, at, dur, peak }) => {
      const t0 = now + at;
      [-0.004, 0.004].forEach((detuneRatio, layerIdx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = layerIdx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq * (1 + detuneRatio), t0);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(950, t0);
        lp.frequency.exponentialRampToValueAtTime(peak ? 2800 : 2100, t0 + 0.08);
        lp.frequency.exponentialRampToValueAtTime(1150, t0 + dur);

        const peakAmp = peak ? (layerIdx === 0 ? 0.068 : 0.082) : layerIdx === 0 ? 0.05 : 0.06;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(peakAmp, t0 + 0.032);
        gain.gain.setValueAtTime(peakAmp * 0.82, t0 + Math.max(0.04, dur * 0.62));
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(fanfareBus);
        osc.start(t0);
        osc.stop(t0 + dur + 0.04);
        this.activeFanfareNodes.push(osc, lp, gain);
      });

      // Harmonic brass fifth + warm sub-horn on downbeat and apex
      if (peak || Math.abs(at - 0.46) < 0.02) {
        const chordRatios = peak ? [0.5, 0.75, 1.25] : [0.5, 0.75];
        chordRatios.forEach((ratio) => {
          const pad = ctx.createOscillator();
          const padLp = ctx.createBiquadFilter();
          const pGain = ctx.createGain();
          pad.type = 'triangle';
          pad.frequency.setValueAtTime(freq * ratio, t0);
          padLp.type = 'lowpass';
          padLp.frequency.setValueAtTime(1400, t0);
          pGain.gain.setValueAtTime(0.001, t0);
          pGain.gain.linearRampToValueAtTime(peak ? 0.052 : 0.04, t0 + 0.05);
          pGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
          pad.connect(padLp);
          padLp.connect(pGain);
          pGain.connect(fanfareBus);
          pad.start(t0);
          pad.stop(t0 + dur + 0.04);
          this.activeFanfareNodes.push(pad, padLp, pGain);
        });
      }
    });

    // 5. Metallic championship cymbal shimmer & golden bell chimes at apex (t = 1.48s)
    const cymbalLen = Math.floor(ctx.sampleRate * 1.4);
    const cymbalBuf = ctx.createBuffer(1, cymbalLen, ctx.sampleRate);
    const cymbalData = cymbalBuf.getChannelData(0);
    for (let i = 0; i < cymbalLen; i++) {
      cymbalData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.42));
    }
    const cymbalSrc = ctx.createBufferSource();
    cymbalSrc.buffer = cymbalBuf;
    const cymbalHp = ctx.createBiquadFilter();
    cymbalHp.type = 'highpass';
    cymbalHp.frequency.setValueAtTime(4800, now + 1.48);
    const cymbalGain = ctx.createGain();
    cymbalGain.gain.setValueAtTime(0.001, now + 1.48);
    cymbalGain.gain.linearRampToValueAtTime(0.085, now + 1.54);
    cymbalGain.gain.exponentialRampToValueAtTime(0.001, now + 2.86);
    cymbalSrc.connect(cymbalHp);
    cymbalHp.connect(cymbalGain);
    cymbalGain.connect(fanfareBus);
    cymbalSrc.start(now + 1.48);
    this.activeFanfareNodes.push(cymbalSrc, cymbalHp, cymbalGain);

    this.playCameraFlashBurst(5);
  }

  public buildTrophyLiftNarrationLine(options: {
    clubName: string;
    competitionName: string;
    shortCompetition?: string;
    year: number;
    tier?: 'mundial' | 'continental' | 'nacional' | 'regional' | 'estadual';
    captainOrMvp?: string;
    coachName?: string;
    decisiveScore?: string;
  }): string {
    const lang = this.getActiveLanguageMeta().code;
    const comp = options.competitionName || options.shortCompetition || 'Campeonato';
    const club = options.clubName || 'Campeão';
    const year = options.year;
    const mvp = options.captainOrMvp?.trim();

    if (lang === 'en') {
      return mvp
        ? `What a historic moment! ${club} lifts the ${year} ${comp} trophy, led by star ${mvp}!`
        : `Champions forever! ${club} raises the ${year} ${comp} trophy in front of a roaring crowd!`;
    }
    if (lang === 'es') {
      return mvp
        ? `¡Momento histórico! ¡${club} levanta el trofeo de ${comp} ${year} con la gran figura ${mvp}!`
        : `¡Campeón eterno! ¡${club} alza la copa de ${comp} ${year} ante una multitud enloquecida!`;
    }

    const tierTag =
      options.tier === 'mundial'
        ? 'O mundo inteiro aplaude!'
        : options.tier === 'continental'
          ? 'Glória eterna no continente!'
          : options.tier === 'nacional'
            ? 'Festa inesquecível em todo o país!'
            : 'Orgulho imenso para a torcida!';

    const templates = [
      mvp
        ? `Atenção, torcedor! É oficial! O ${club} ergue a taça da ${comp} de ${year}! Destaque absoluto para ${mvp}! ${tierTag}`
        : `Atenção, torcedor! É oficial! O ${club} ergue a taça da ${comp} de ${year}! ${tierTag}`,
      mvp
        ? `Sobe o troféu da ${comp} de ${year}! O ${club} levanta a taça com ${mvp} comandando a festa no museu! ${tierTag}`
        : `Sobe o troféu da ${comp} de ${year}! O ${club} celebra mais um capítulo dourado diante da nação! ${tierTag}`,
      options.coachName
        ? `É campeão! Sob o comando de ${options.coachName}, o ${club} ergue a taça da ${comp} de ${year}! ${tierTag}`
        : `É campeão! O ${club} ergue a taça da ${comp} temporada ${year}! ${tierTag}`,
    ];
    const seed = (club.length + comp.length + year + Math.floor(Math.random() * templates.length)) % templates.length;
    return templates[seed];
  }

  public playTrophyLiftNarration(
    options: {
      clubName: string;
      competitionName: string;
      shortCompetition?: string;
      year: number;
      tier?: 'mundial' | 'continental' | 'nacional' | 'regional' | 'estadual';
      captainOrMvp?: string;
      coachName?: string;
      decisiveScore?: string;
    },
    delayMs = 620
  ): string {
    const line = this.buildTrophyLiftNarrationLine(options);
    if (this.trophyNarrationTimer) {
      clearTimeout(this.trophyNarrationTimer);
      this.trophyNarrationTimer = null;
    }

    if (this.muted || this.mixer.narrationVolume <= 0.01) {
      return line;
    }

    const triggerSpeak = () => {
      this.trophyNarrationTimer = null;
      this.speakPtBr(line, true, true);
    };

    if (delayMs > 0) {
      this.trophyNarrationTimer = setTimeout(triggerSpeak, delayMs);
    } else {
      triggerSpeak();
    }
    return line;
  }

  public playConsoleBoot(consoleId: 'ps5' | 'xbox_series_x' | 'switch_oled') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (consoleId === 'switch_oled') {
      // Crisp Joy-Con dual click snap
      [587.33, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.085);
        gain.gain.setValueAtTime(0.08, now + i * 0.085);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.14);
        osc.connect(gain);
        gain.connect(this.getSfxDest(ctx));
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.16);
      });
      return;
    }

    const freqs =
      consoleId === 'ps5'
        ? [261.63, 329.63, 392.0, 493.88, 587.33]
        : [98.0, 146.83, 196.0, 246.94];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = consoleId === 'ps5' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(consoleId === 'ps5' ? 0.045 : 0.055, now + idx * 0.06 + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(gain);
      gain.connect(this.getSfxDest(ctx));
      osc.start(now + idx * 0.06);
      osc.stop(now + 1.2);
    });
  }

  /**
   * Som realista de microfone de mesa ligando (clique mecânico + grave da cápsula + chiado sutil de linha ativa)
   */
  public playMicPowerOn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    // 1. Clique físico do botão do microfone
    const clickBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.018), ctx.sampleRate);
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickData.length; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickData.length * 0.18));
    }
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(2600, now);
    clickFilter.Q.setValueAtTime(2.4, now);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.24, now);
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(dest);
    clickSrc.start(now);

    // 2. Impacto grave típico de microfone condensador entrando no PA
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(118, now + 0.012);
    thumpOsc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    thumpGain.gain.setValueAtTime(0.001, now + 0.012);
    thumpGain.gain.linearRampToValueAtTime(0.18, now + 0.022);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(dest);
    thumpOsc.start(now + 0.012);
    thumpOsc.stop(now + 0.14);

    // 3. Tom sutil de linha aberta / phantom power estabilizando
    const pingOsc = ctx.createOscillator();
    const pingGain = ctx.createGain();
    pingOsc.type = 'sine';
    pingOsc.frequency.setValueAtTime(840, now + 0.025);
    pingOsc.frequency.exponentialRampToValueAtTime(1260, now + 0.095);
    pingGain.gain.setValueAtTime(0.001, now + 0.025);
    pingGain.gain.linearRampToValueAtTime(0.026, now + 0.045);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    pingOsc.connect(pingGain);
    pingGain.connect(dest);
    pingOsc.start(now + 0.025);
    pingOsc.stop(now + 0.17);
  }

  /**
   * Rajada realista de obturadores DSLR e flashes de xenônio da imprensa
   */
  public playCameraFlashBurst(burstCount = 3) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = this.getSfxDest(ctx);
    const count = Math.max(1, Math.min(7, burstCount));

    let offsetSec = 0;
    for (let b = 0; b < count; b++) {
      const startAt = ctx.currentTime + offsetSec;

      // Disparo duplo de cortina/espelho DSLR
      [0, 0.036].forEach((curtainOffset, idx) => {
        const t = startAt + curtainOffset;
        const len = Math.floor(ctx.sampleRate * 0.022);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.16));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime((idx === 0 ? 1950 : 3350) + Math.random() * 480, t);
        bp.Q.setValueAtTime(2.6, t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.16 : 0.12, t);
        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        src.start(t);
      });

      // Estalo elétrico sutil do flash de xenônio
      const flashOsc = ctx.createOscillator();
      const flashGain = ctx.createGain();
      flashOsc.type = 'triangle';
      flashOsc.frequency.setValueAtTime(4800 + Math.random() * 1400, startAt);
      flashOsc.frequency.exponentialRampToValueAtTime(2100, startAt + 0.018);
      flashGain.gain.setValueAtTime(0.032, startAt);
      flashGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.02);
      flashOsc.connect(flashGain);
      flashGain.connect(dest);
      flashOsc.start(startAt);
      flashOsc.stop(startAt + 0.022);

      offsetSec += 0.095 + Math.random() * 0.15;
    }
  }

  /**
   * Reação imediata de murmúrio dos jornalistas após declaração ou pauta tensa
   */
  public playPressMurmurReaction(mood: 'positive' | 'tense' | 'neutral' = 'neutral') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = this.getSfxDest(ctx);
    const now = ctx.currentTime;
    const voiceLayers = mood === 'tense' ? 5 : 4;

    for (let v = 0; v < voiceLayers; v++) {
      const delay = v * (0.07 + Math.random() * 0.09);
      const duration = 0.55 + Math.random() * 0.45;
      const len = Math.floor(ctx.sampleRate * duration);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);

      let pink = 0;
      const syllableHz = 4.5 + Math.random() * 3.5;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        pink = (pink + 0.06 * white) / 1.06;
        const progress = i / len;
        const env = Math.sin(progress * Math.PI);
        const cadence = 0.55 + 0.45 * Math.sin((i / ctx.sampleRate) * Math.PI * 2 * syllableHz);
        data[i] = pink * 2.4 * env * cadence;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      const baseHz = mood === 'tense' ? 640 + v * 115 : mood === 'positive' ? 380 + v * 85 : 460 + v * 95;
      formant.frequency.setValueAtTime(baseHz, now + delay);
      formant.Q.setValueAtTime(mood === 'tense' ? 2.8 : 2.1, now + delay);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(mood === 'tense' ? 0.085 : 0.065, now + delay + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);

      src.connect(formant);
      formant.connect(gain);
      gain.connect(dest);
      src.start(now + delay);
    }

    if (this.pressAmbienceGain && this.pressAmbienceRoom === 'press' && !this.muted) {
      this.pressAmbienceGain.gain.cancelScheduledValues(now);
      this.pressAmbienceGain.gain.setTargetAtTime(mood === 'tense' ? 0.125 : 0.105, now, 0.08);
      this.pressAmbienceGain.gain.setTargetAtTime(0.075, now + 0.9, 0.35);
    }
  }

  /**
   * Aplausos em camadas da diretoria em sala executiva de madeira
   */
  public playBoardApplause(intensity: 'polite' | 'enthusiastic' = 'polite') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = this.getSfxDest(ctx);
    const now = ctx.currentTime;

    const clapCount = intensity === 'enthusiastic' ? 28 : 16;
    const totalSpan = intensity === 'enthusiastic' ? 2.1 : 1.35;

    for (let c = 0; c < clapCount; c++) {
      const norm = c / clapCount;
      const t = now + norm * totalSpan + (Math.random() - 0.5) * 0.07;
      const safeStart = Math.max(now, t);
      const len = Math.floor(ctx.sampleRate * 0.036);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);

      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950 + Math.random() * 1250, safeStart);
      bp.Q.setValueAtTime(1.5 + Math.random() * 0.9, safeStart);

      // Envelope global sobe rápido no início e decai suavemente no final
      const swell = Math.sin(Math.min(1, Math.max(0.05, norm)) * Math.PI);
      const amp = (intensity === 'enthusiastic' ? 0.14 : 0.1) * (0.55 + 0.45 * swell);

      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, safeStart);
      g.gain.exponentialRampToValueAtTime(0.001, safeStart + 0.04);

      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(safeStart);
    }
  }

  /**
   * Ambiência contínua da Sala de Imprensa (murmúrios contínuos + flashes esparsos) ou Sala da Diretoria
   */
  public startPressBoardAmbience(room: 'press' | 'board') {
    this.stopPressBoardAmbience();
    this.pressAmbienceRoom = room;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    const masterGain = ctx.createGain();
    const targetLevel = this.muted ? 0 : room === 'press' ? 0.075 : 0.025;
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetLevel, now + 0.35);
    masterGain.connect(dest);
    this.pressAmbienceGain = masterGain;

    // Cria ruído filtrado contínuo modulando cadência de sala cheia / executiva
    const bufferLen = Math.floor(ctx.sampleRate * 4.5);
    const buffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const ch = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      const tSec = i / ctx.sampleRate;
      const cadenceA = 0.72 + 0.28 * Math.sin(tSec * Math.PI * 2 * 0.44);
      const cadenceB = 0.8 + 0.2 * Math.sin(tSec * Math.PI * 2 * 1.15);
      ch[i] = last * 2.5 * cadenceA * cadenceB;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = room === 'press' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(room === 'press' ? 540 : 220, now);
    filter.Q.setValueAtTime(room === 'press' ? 1.15 : 0.7, now);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.28, now);
    lfoGain.gain.setValueAtTime(room === 'press' ? 110 : 35, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(masterGain);

    src.start(now);
    lfo.start(now);
    this.pressAmbienceNodes.push(src, lfo, filter, lfoGain, masterGain);

    if (room === 'press') {
      const scheduleSparseFlash = () => {
        if (this.pressAmbienceRoom !== 'press') return;
        const nextMs = 2900 + Math.random() * 3400;
        this.pressFlashTimer = setTimeout(() => {
          if (this.pressAmbienceRoom !== 'press') return;
          if (!this.muted) {
            this.playCameraFlashBurst(Math.random() > 0.65 ? 2 : 1);
          }
          scheduleSparseFlash();
        }, nextMs);
      };
      scheduleSparseFlash();
    }
  }

  public stopPressBoardAmbience() {
    this.pressAmbienceRoom = null;
    if (this.pressFlashTimer) {
      clearTimeout(this.pressFlashTimer);
      this.pressFlashTimer = null;
    }
    const nodes = this.pressAmbienceNodes;
    this.pressAmbienceNodes = [];
    this.pressAmbienceGain = null;

    nodes.forEach((node) => {
      try {
        node.stop?.();
      } catch {
        // ignore already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore disconnect
      }
    });
  }

  /**
   * Bip realista de leitor de cartão de embarque / passaporte + trava da catraca de embarque
   */
  public playBoardingPassScan() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    [1920, 2560].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      gain.gain.setValueAtTime(0.001, now + idx * 0.075);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.075 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.085);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.095);
    });

    // Clique mecânico da porta/ponte de embarque
    const lockLen = Math.floor(ctx.sampleRate * 0.03);
    const lockBuf = ctx.createBuffer(1, lockLen, ctx.sampleRate);
    const lockCh = lockBuf.getChannelData(0);
    for (let i = 0; i < lockLen; i++) {
      lockCh[i] = (Math.random() * 2 - 1) * Math.exp(-i / (lockLen * 0.2));
    }
    const lockSrc = ctx.createBufferSource();
    lockSrc.buffer = lockBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now + 0.16);
    const lGain = ctx.createGain();
    lGain.gain.setValueAtTime(0.14, now + 0.16);
    lockSrc.connect(lp);
    lp.connect(lGain);
    lGain.connect(dest);
    lockSrc.start(now + 0.16);
  }

  /**
   * Sinal sonoro clássico de cabine ("ding-dong") antes da partida do voo ou ônibus
   */
  public playCabinChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    [783.99, 587.33].forEach((freq, idx) => {
      const startAt = now + idx * 0.24;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.095, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.62);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(startAt);
      osc.stop(startAt + 0.65);
    });
  }

  /**
   * Ambiência contínua realista para embarque/viagem de avião, ônibus ou túnel do estádio
   */
  public startTravelAmbience(mode: 'airplane' | 'bus' | 'tunnel') {
    this.stopTravelAmbience();
    this.travelAmbienceMode = mode;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    const masterGain = ctx.createGain();
    const targetLevel = this.muted
      ? 0
      : mode === 'airplane'
        ? 0.09
        : mode === 'bus'
          ? 0.08
          : 0.085;
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetLevel, now + 0.45);
    masterGain.connect(dest);
    this.travelAmbienceGain = masterGain;

    const bufferLen = Math.floor(ctx.sampleRate * 4.0);
    const buf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.03 * white) / 1.03;
      const tSec = i / ctx.sampleRate;
      const pulse =
        mode === 'bus'
          ? 0.85 + 0.15 * Math.sin(tSec * Math.PI * 2 * 3.4)
          : 0.9 + 0.1 * Math.sin(tSec * Math.PI * 2 * 0.5);
      data[i] = brown * 2.8 * pulse;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'tunnel' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(
      mode === 'airplane' ? 380 : mode === 'bus' ? 240 : 460,
      now
    );
    filter.Q.setValueAtTime(mode === 'tunnel' ? 0.95 : 0.7, now);

    noiseSrc.connect(filter);
    filter.connect(masterGain);
    noiseSrc.start(now);
    this.travelAmbienceNodes.push(noiseSrc, filter, masterGain);

    // Subtle turbine or diesel cabin hum
    if (mode === 'airplane' || mode === 'bus') {
      const hum = ctx.createOscillator();
      const humGain = ctx.createGain();
      hum.type = mode === 'airplane' ? 'sine' : 'triangle';
      hum.frequency.setValueAtTime(mode === 'airplane' ? 84 : 58, now);
      humGain.gain.setValueAtTime(mode === 'airplane' ? 0.16 : 0.14, now);
      hum.connect(humGain);
      humGain.connect(masterGain);
      hum.start(now);
      this.travelAmbienceNodes.push(hum, humGain);
    }
  }

  public stopTravelAmbience() {
    this.travelAmbienceMode = null;
    const nodes = this.travelAmbienceNodes;
    this.travelAmbienceNodes = [];
    this.travelAmbienceGain = null;

    nodes.forEach((node) => {
      try {
        node.stop?.();
      } catch {
        // ignore
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    });
  }
}

export const audioSynth = new FootballAudioSynth();

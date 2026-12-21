import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Sun,
  Moon,
  Sunset,
  Volume2,
  VolumeX,
  LogOut,
  Shield,
  Tv,
  Music,
  Mic,
  MicOff,
  Users,
  Gamepad2,
  RotateCcw,
  Flame,
  ClipboardList,
  Captions,
  Cpu,
  Gauge,
  Square,
  MessageSquare,
  Trophy,
  Target,
  AlertTriangle,
  CloudRain,
  Monitor,
  Smartphone,
  Tablet,
  Sparkles,
  Eye,
  EyeOff,
  GraduationCap,
  X,
} from 'lucide-react';
import { DEFAULT_CONTROL_BINDINGS, FootballEngine3D } from '../engine/FootballEngine3D';
import { LANGUAGE_OPTIONS, useLanguage } from '../data/i18n';
import { audioSynth } from '../engine/audioSynth';
import {
  BROADCAST_PROFILES,
  ClubTorcidaSong,
  getClubAnthem,
  getClubTorcidaChant,
  getClubTorcidaPlaylist,
} from '../data/clubCulture';
import {
  CONSOLE_PRODUCTS_BY_ID,
  DEFAULT_CONSOLE_BUTTON_SCHEME,
} from '../data/consoleStoreUtils';
import {
  CELEBRATION_CATALOG,
  loadPreferredCelebration,
  savePreferredCelebration,
} from '../data/customization';
import { LIGHTING_PRESET_OPTIONS } from '../data/customCrestKitUtils';
import {
  BroadcastStyle,
  CameraPreset,
  CommentaryLine,
  ConsoleModelId,
  ControlBindings,
  ControlDeviceProfile,
  FcCelebrationStyle,
  FirstPersonSceneMode,
  FormationId,
  LightingPreset,
  MatchConfig,
  MatchHudSnapshot,
  MatchPlayerPerformance,
  MatchStats,
  SquadPlayer,
  TacticalMentality,
  TeamTactics,
  TrophyTier,
  VirtualAnalogSettings,
} from '../types/football';
import { AuthoritativeMatchFrame, LiveMatchInput } from '../types/multiplayer';
import { AwardCeremonyModal } from './AwardCeremonyModal';
import { ClubCrest } from './ClubCrest';
import { FirstPersonExperienceModal } from './FirstPersonExperienceModal';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { BrazilAnthemsModal } from './BrazilAnthemsModal';
import { PostMatchSummary } from './PostMatchSummary';
import { PreGameOverlay } from './PreGameOverlay';
import { AudioMixerPanel } from './AudioMixerPanel';
import { ImmersiveAnthemPanel } from './ImmersiveAnthemPanel';
import { MatchCommentaryTicker } from './MatchCommentaryTicker';
import { FootballTutorialModal, MatchTutorialDock } from './FootballTutorialModal';
import {
  ALL_TUTORIAL_ACTIONS,
  TutorialActionType,
  hasSeenTutorial,
  loadCompletedTutorialActions,
  markTutorialSeen,
  saveCompletedTutorialActions,
} from '../data/tutorialCurriculum';

const CONTROLS_STORAGE_KEY = 'fsm_br_controls_v1';
const ANALOG_STORAGE_KEY = 'fsm_br_analog_v1';
const VOICE_STORAGE_KEY = 'fsm_br_voice_v1';

const DEFAULT_ANALOG_SETTINGS: VirtualAnalogSettings = {
  enabled: true,
  size: 'md',
  opacity: 0.92,
};

const CONTROL_ACTION_LABELS: { key: keyof ControlBindings; label: string; group: 'move' | 'action' }[] = [
  { key: 'up', label: 'Movimentar: Cima', group: 'move' },
  { key: 'down', label: 'Movimentar: Baixo', group: 'move' },
  { key: 'left', label: 'Movimentar: Esquerda', group: 'move' },
  { key: 'right', label: 'Movimentar: Direita', group: 'move' },
  { key: 'sprint', label: 'Correr (Arrancada)', group: 'move' },
  { key: 'pass', label: 'Toque / Passe / Trocar', group: 'action' },
  { key: 'through', label: 'Lançamento / Desarme', group: 'action' },
  { key: 'shoot', label: 'Chute ao Gol / Carrinho', group: 'action' },
  { key: 'shield', label: 'Proteger a Bola (Segurar)', group: 'action' },
  { key: 'trap', label: 'Dominar / Controle Orientado', group: 'action' },
  { key: 'skill', label: 'Drible / Pedalada', group: 'action' },
  { key: 'bodyDuel', label: 'Disputar Corpo a Corpo', group: 'action' },
];

function formatKeyLabel(code?: string): string {
  if (!code) return '-';
  if (code === 'Space') return 'Espaço';
  if (code === 'ShiftLeft') return 'Shift E';
  if (code === 'ShiftRight') return 'Shift D';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function loadStoredControls(): ControlBindings {
  try {
    const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTROL_BINDINGS };
    return { ...DEFAULT_CONTROL_BINDINGS, ...(JSON.parse(raw) as Partial<ControlBindings>) };
  } catch {
    return { ...DEFAULT_CONTROL_BINDINGS };
  }
}

function loadStoredAnalog(): VirtualAnalogSettings {
  try {
    const raw = localStorage.getItem(ANALOG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ANALOG_SETTINGS };
    return { ...DEFAULT_ANALOG_SETTINGS, ...(JSON.parse(raw) as Partial<VirtualAnalogSettings>) };
  } catch {
    return { ...DEFAULT_ANALOG_SETTINGS };
  }
}

function loadStoredVoice(): { rate: number; uri: string | null } {
  try {
    const raw = localStorage.getItem(VOICE_STORAGE_KEY);
    if (!raw) return { rate: 1.0, uri: null };
    const parsed = JSON.parse(raw) as { rate?: number; uri?: string | null };
    return {
      rate: typeof parsed.rate === 'number' ? parsed.rate : 1.0,
      uri: typeof parsed.uri === 'string' ? parsed.uri : null,
    };
  } catch {
    return { rate: 1.0, uri: null };
  }
}

interface MatchViewportProps {
  config: MatchConfig;
  deviceProfile?: ControlDeviceProfile;
  equippedConsole?: ConsoleModelId | null;
  hapticsEnabled?: boolean;
  switchHandheldHud?: boolean;
  onOpenConsoleStore?: () => void;
  onChangeDeviceProfile?: (profile: ControlDeviceProfile) => void;
  onExit: (result?: {
    homeGoals: number;
    awayGoals: number;
    stats: MatchStats;
    playerPerformances?: MatchPlayerPerformance[];
  }) => void;
  remoteContext?: {
    side: 'home' | 'away';
    latestFrame: AuthoritativeMatchFrame | null;
    sendInput: (input: LiveMatchInput) => void;
    resumeSecondHalf: () => void;
  };
}

const MENTALITY_LABELS: Record<TacticalMentality, string> = {
  defensive: 'Defensiva',
  balanced: 'Equilibrada',
  attacking: 'Ofensiva',
  high_press: 'Pressão Total',
};

const BROADCAST_KEYS: BroadcastStyle[] = [
  'tv_aberta',
  'tv_domingo',
  'premiere',
  'ppv_ultra',
  'ppv_noir',
  'sportv',
  'caze_stream',
];

type CommentaryFilter = 'all' | 'chances' | 'discipline';

function getCommentaryEventMeta(type: CommentaryLine['type']): {
  label: string;
  textClass: string;
  cardColor?: 'yellow' | 'red';
} {
  switch (type) {
    case 'goal':
      return { label: 'GOL', textClass: 'text-amber-300' };
    case 'shot_on_target':
      return { label: 'NO ALVO', textClass: 'text-emerald-300' };
    case 'shot':
      return { label: 'CHUTE', textClass: 'text-sky-300' };
    case 'corner':
      return { label: 'ESCANTEIO', textClass: 'text-sky-300' };
    case 'yellow_card':
      return { label: 'AMARELO', textClass: 'text-amber-300', cardColor: 'yellow' };
    case 'red_card':
      return { label: 'VERMELHO', textClass: 'text-rose-300', cardColor: 'red' };
    case 'foul':
      return { label: 'FALTA', textClass: 'text-orange-300' };
    case 'card':
      return { label: 'CARTÃO / FALTA', textClass: 'text-rose-300' };
    case 'save':
      return { label: 'DEFESA / TRAVE', textClass: 'text-emerald-300' };
    case 'tackle':
      return { label: 'DESARME', textClass: 'text-teal-300' };
    case 'sub':
      return { label: 'SUBSTITUIÇÃO', textClass: 'text-violet-300' };
    case 'tactics':
      return { label: 'TÁTICA', textClass: 'text-indigo-300' };
    case 'chant':
      return { label: 'TORCIDA', textClass: 'text-orange-300' };
    default:
      return { label: 'LANCE', textClass: 'text-slate-300' };
  }
}

function matchesCommentaryFilter(line: CommentaryLine, filter: CommentaryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'chances') {
    return (
      line.type === 'goal' ||
      line.type === 'shot_on_target' ||
      line.type === 'shot' ||
      line.type === 'save' ||
      line.type === 'corner'
    );
  }
  return (
    line.type === 'foul' ||
    line.type === 'yellow_card' ||
    line.type === 'red_card' ||
    line.type === 'card' ||
    line.type === 'tackle'
  );
}

export const MatchViewport: React.FC<MatchViewportProps> = ({
  config,
  deviceProfile,
  equippedConsole = null,
  hapticsEnabled = true,
  switchHandheldHud = true,
  onOpenConsoleStore,
  onChangeDeviceProfile,
  onExit,
  remoteContext,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FootballEngine3D | null>(null);
  const remoteSendRef = useRef(remoteContext?.sendInput);
  remoteSendRef.current = remoteContext?.sendInput;

  const [localDeviceProfile, setLocalDeviceProfile] = useState<ControlDeviceProfile>(() => {
    try {
      const saved = localStorage.getItem('fsm_br_device_profile_v1');
      if (saved === 'desktop' || saved === 'console' || saved === 'mobile' || saved === 'tablet') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'desktop';
  });
  const activeDeviceProfile = deviceProfile ?? localDeviceProfile;
  const handleSelectDeviceProfile = (next: ControlDeviceProfile) => {
    setLocalDeviceProfile(next);
    if (next === 'console') {
      setCameraPreset('hypermotion');
      engineRef.current?.setCameraPreset('hypermotion');
    }
    try {
      localStorage.setItem('fsm_br_device_profile_v1', next);
    } catch {
      // ignore
    }
    onChangeDeviceProfile?.(next);
  };

  const userSide: 'home' | 'away' = remoteContext?.side ?? config.userSide ?? 'home';
  const userClub = userSide === 'home' ? config.homeClub : config.awayClub;

  const [hud, setHud] = useState<MatchHudSnapshot>({
    homeGoals: 0,
    awayGoals: 0,
    clockMinutes: 0,
    clockSeconds: 0,
    half: 1,
    phase: config.enableCeremony !== false && !remoteContext ? 'intro' : 'kickoff',
    lastScorerName: '',
    lastScorerClubId: '',
    shotPower: 0,
    activePlayerName: (userSide === 'home' ? config.customHomeSquad ?? config.homeClub.squad : config.customAwaySquad ?? config.awayClub.squad)[10]?.name ?? 'Atacante',
    activePlayerNumber: (userSide === 'home' ? config.customHomeSquad ?? config.homeClub.squad : config.customAwaySquad ?? config.awayClub.squad)[10]?.number ?? 9,
    homeMentality: (userSide === 'home' ? config.homeTactics?.mentality : config.awayTactics?.mentality) ?? 'balanced',
    simulationMode: !remoteContext && Boolean(config.simulationMode),
    simSpeed: config.simSpeed ?? 1,
    subsUsedHome: 0,
    subsUsedAway: 0,
    stats: {
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      homeShotsOnTarget: 0,
      awayShotsOnTarget: 0,
      homePossession: 50,
      awayPossession: 50,
      homePasses: 0,
      awayPasses: 0,
      homeTackles: 0,
      awayTackles: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeSaves: 0,
      awaySaves: 0,
    },
  });

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(() =>
    (deviceProfile ?? localDeviceProfile) === 'console' ? 'hypermotion' : 'tv'
  );
  const [lighting, setLighting] = useState<LightingPreset>(config.lighting);
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>(config.broadcastStyle ?? 'premiere');
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [aiNarrationEnabled, setAiNarrationEnabled] = useState(true);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [activeSubtitle, setActiveSubtitle] = useState<CommentaryLine | null>(null);
  const [commentaryOpen, setCommentaryOpen] = useState(false);
  const [commentaryFilter, setCommentaryFilter] = useState<CommentaryFilter>('all');
  const [dockOpen, setDockOpen] = useState(true);
  const [showFullHud, setShowFullHud] = useState(false);
  const [cleanScreenMode, setCleanScreenMode] = useState(false);
  const [hyperRealQuality, setHyperRealQuality] = useState(true);
  const [muted, setMuted] = useState(audioSynth.isMuted());
  const [subsOpen, setSubsOpen] = useState(false);
  const [torcidaOpen, setTorcidaOpen] = useState(false);
  const [anthemPanelOpen, setAnthemPanelOpen] = useState(false);
  const [anthemsOpen, setAnthemsOpen] = useState(false);
  const [anthemsTab, setAnthemsTab] = useState<'nacional' | 'estadual' | 'clube' | 'torcida'>('nacional');
  const [activeMatchChantId, setActiveMatchChantId] = useState<string | null>(null);
  const { language, setLanguage, t } = useLanguage();
  const [controlsOpen, setControlsOpen] = useState(false);
  const [preGameDrawerOpen, setPreGameDrawerOpen] = useState(false);
  const [povOpen, setPovOpen] = useState(false);
  const [povMode, setPovMode] = useState<FirstPersonSceneMode>('tunnel');
  const [celebrationPickerOpen, setCelebrationPickerOpen] = useState(false);
  const [selectedCelebration, setSelectedCelebration] = useState<FcCelebrationStyle | 'auto'>(
    loadPreferredCelebration
  );
  const [tutorialModalOpen, setTutorialModalOpen] = useState(false);
  const [tutorialDockOpen, setTutorialDockOpen] = useState<boolean>(
    () => !remoteContext && (Boolean(config.isTutorialMatch) || !hasSeenTutorial())
  );
  const [completedTutorialActions, setCompletedTutorialActions] = useState<TutorialActionType[]>(
    loadCompletedTutorialActions
  );
  const [homeTactics, setHomeTactics] = useState<TeamTactics>(
    () =>
      (userSide === 'home' ? config.homeTactics : config.awayTactics) ?? {
        formation: '4-3-3',
        mentality: 'balanced',
        passingStyle: 'mixed',
        pressing: 62,
        lineHeight: 55,
      }
  );
  const awayTactics = useMemo<TeamTactics>(
    () =>
      (userSide === 'home' ? config.awayTactics : config.homeTactics) ?? {
        formation: '4-4-2',
        mentality: 'balanced',
        passingStyle: 'mixed',
        pressing: 55,
        lineHeight: 50,
      },
    [config.awayTactics, config.homeTactics, userSide]
  );
  const [listeningAction, setListeningAction] = useState<keyof ControlBindings | null>(null);
  const [controlBindings, setControlBindings] = useState<ControlBindings>(loadStoredControls);
  const [analogSettings, setAnalogSettings] = useState<VirtualAnalogSettings>(loadStoredAnalog);
  const initialVoice = useMemo(loadStoredVoice, []);
  const [voiceRate, setVoiceRate] = useState<number>(initialVoice.rate);
  const [voiceUri, setVoiceUri] = useState<string | null>(initialVoice.uri);
  const [ptVoices, setPtVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedOutSlot, setSelectedOutSlot] = useState<number>(10);
  const [modalTab, setModalTab] = useState<'team' | 'players'>('team');

  // Knockout Extra Time & Penalty Shootout State
  const [shootoutStage, setShootoutStage] = useState<'decision' | 'kicking'>('decision');
  const [shootoutTurn, setShootoutTurn] = useState<'home' | 'away'>('home');
  const [shootoutHomeKicks, setShootoutHomeKicks] = useState<('hit' | 'miss')[]>([]);
  const [shootoutAwayKicks, setShootoutAwayKicks] = useState<('hit' | 'miss')[]>([]);
  const [shootoutLastNote, setShootoutLastNote] = useState<string>(
    'Escolha o canto para bater ou defender!'
  );
  const [shootoutWinnerDraft, setShootoutWinnerDraft] = useState<{
    winner: 'home' | 'away';
    homeScore: number;
    awayScore: number;
    heroGkName?: string;
    decisiveTakerName?: string;
  } | null>(null);
  const [shootoutResult, setShootoutResult] = useState<MatchStats['penaltyShootout'] | null>(null);
  const [matchCeremonyOpen, setMatchCeremonyOpen] = useState(false);

  // Virtual Analog Stick & Sprint Pad State
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [stickOffset, setStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [virtualSprint, setVirtualSprint] = useState(false);
  const stickVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const [showConsoleTouchPad, setShowConsoleTouchPad] = useState(false);
  const [connectedGamepadName, setConnectedGamepadName] = useState<string | null>(null);
  const gamepadActiveRef = useRef(false);
  const lastRumbledEventIdRef = useRef<string | null>(null);

  const consoleProduct = equippedConsole ? CONSOLE_PRODUCTS_BY_ID[equippedConsole] : null;
  const consoleScheme = consoleProduct?.buttonScheme ?? DEFAULT_CONSOLE_BUTTON_SCHEME;

  const userSquadPool = useMemo(() => {
    const base =
      userSide === 'home'
        ? config.customHomeSquad ?? config.homeClub.squad
        : config.customAwaySquad ?? config.awayClub.squad;
    return base;
  }, [config.customAwaySquad, config.customHomeSquad, config.homeClub.squad, config.awayClub.squad, userSide]);

  const [activeStarters, setActiveStarters] = useState<SquadPlayer[]>(() =>
    userSquadPool.slice(0, 11)
  );
  const [benchPlayers, setBenchPlayers] = useState<SquadPlayer[]>(() => {
    const reserves = userSquadPool.slice(11);
    if (reserves.length >= 3) return reserves;
    // Provide club reserve depth if base squad has only 11
    return [
      {
        id: `res-${userClub.id}-12`,
        number: 18,
        name: 'Gabriel Silva',
        position: 'ATA',
        rating: Math.max(70, userClub.rating.att - 3),
        pace: 85,
        shooting: 78,
        passing: 73,
        dribbling: 81,
        defending: 44,
        physical: 74,
        skinTone: '#b57b52',
        hairColor: '#181512',
      },
      {
        id: `res-${userClub.id}-13`,
        number: 20,
        name: 'Lucas Mendes',
        position: 'MEI',
        rating: Math.max(71, userClub.rating.mid - 2),
        pace: 79,
        shooting: 74,
        passing: 82,
        dribbling: 80,
        defending: 58,
        physical: 72,
        skinTone: '#d9a47e',
        hairColor: '#2c221b',
      },
      {
        id: `res-${userClub.id}-14`,
        number: 15,
        name: 'Bruno Rocha',
        position: 'VOL',
        rating: Math.max(70, userClub.rating.def - 2),
        pace: 76,
        shooting: 66,
        passing: 77,
        dribbling: 72,
        defending: 80,
        physical: 82,
        skinTone: '#8c5533',
        hairColor: '#181512',
      },
    ];
  });

  const subsUsed = userSide === 'home' ? (hud.subsUsedHome ?? 0) : (hud.subsUsedAway ?? 0);
  const isSimMode = Boolean(hud.simulationMode);
  const simSpeed = hud.simSpeed ?? 1;

  useEffect(() => {
    if (!engineRef.current) return;
    setActiveStarters(engineRef.current.getActiveStarters(userSide));
    setBenchPlayers(engineRef.current.getBenchPlayers(userSide));
  }, [hud.subsUsedHome, hud.subsUsedAway, userSide]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new FootballEngine3D(
      el,
      config,
      (snapshot) => setHud(snapshot),
      remoteContext
        ? {
            side: remoteContext.side,
            sendInput: (inp) => remoteSendRef.current?.(inp),
          }
        : undefined
    );
    engine.setCameraPreset(cameraPreset);
    engine.setControlBindings(controlBindings);
    engine.setCommentaryVoiceRate(voiceRate);
    engine.setCommentaryVoiceUri(voiceUri);
    engine.setTutorialActionListener((action) => {
      setCompletedTutorialActions((prev) => {
        if (prev.includes(action)) return prev;
        const next = [...prev, action];
        saveCompletedTutorialActions(next);
        if (ALL_TUTORIAL_ACTIONS.every((a) => next.includes(a))) {
          markTutorialSeen();
        }
        return next;
      });
    });
    engineRef.current = engine;

    const refreshVoices = () => {
      setPtVoices(engine.getAvailablePtVoices());
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      } else if (e.code === 'Escape' && !remoteContext) {
        setHud((curr) => {
          if (curr.phase === 'intro') return curr;
          const nextPause = curr.phase !== 'paused';
          engine.setPaused(nextPause);
          return curr;
        });
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      }
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally initialize WebGL engine once per match session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setControlBindings(controlBindings);
    try {
      localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(controlBindings));
    } catch {
      // ignore storage errors
    }
  }, [controlBindings]);

  useEffect(() => {
    try {
      localStorage.setItem(ANALOG_STORAGE_KEY, JSON.stringify(analogSettings));
    } catch {
      // ignore storage errors
    }
  }, [analogSettings]);

  useEffect(() => {
    engineRef.current?.setCommentaryVoiceRate(voiceRate);
    engineRef.current?.setCommentaryVoiceUri(voiceUri);
    try {
      localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify({ rate: voiceRate, uri: voiceUri }));
    } catch {
      // ignore storage errors
    }
  }, [voiceRate, voiceUri]);

  useEffect(() => {
    engineRef.current?.setInputSuspended(controlsOpen || tutorialModalOpen);
    if (!controlsOpen) {
      setListeningAction(null);
    } else if (engineRef.current) {
      setPtVoices(engineRef.current.getAvailablePtVoices());
    }
  }, [controlsOpen, tutorialModalOpen]);

  useEffect(() => {
    if (!listeningAction) return;
    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      const nextCode = e.code;
      setControlBindings((prev) => {
        const updated: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS, ...prev };
        const oldCode = updated[listeningAction] ?? DEFAULT_CONTROL_BINDINGS[listeningAction] ?? '';
        // Swap cleanly if nextCode is already assigned to another action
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
    window.addEventListener('keydown', handleCaptureKey, { capture: true });
    return () => window.removeEventListener('keydown', handleCaptureKey, { capture: true });
  }, [listeningAction]);

  useEffect(() => {
    if (remoteContext?.latestFrame && engineRef.current) {
      engineRef.current.applyRemoteFrame(remoteContext.latestFrame);
    }
  }, [remoteContext?.latestFrame]);

  const handleCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  };

  const handleLighting = (preset: LightingPreset) => {
    setLighting(preset);
    engineRef.current?.applyLightingPreset(preset);
  };

  const handleToggleHyperReal = () => {
    const next = !hyperRealQuality;
    setHyperRealQuality(next);
    engineRef.current?.setHyperRealQuality(next);
  };

  const handleToggleCleanScreen = () => {
    const next = !cleanScreenMode;
    setCleanScreenMode(next);
    engineRef.current?.setShowPitchIndicators(!next);
  };

  const handleBroadcastChange = (style: BroadcastStyle) => {
    setBroadcastStyle(style);
    engineRef.current?.setBroadcastStyle(style);
  };

  const handleSpeechToggle = () => {
    const next = !speechEnabled;
    setSpeechEnabled(next);
    engineRef.current?.setCommentarySpeech(next);
  };

  const handleAiNarrationToggle = () => {
    const next = !aiNarrationEnabled;
    setAiNarrationEnabled(next);
    engineRef.current?.setAiNarrationEnabled(next);
  };

  const handleMuteToggle = () => {
    const next = !muted;
    setMuted(next);
    audioSynth.setMuted(next);
  };

  const updateAnalogFromClientPos = (clientX: number, clientY: number, sprintOverride?: boolean) => {
    const base = stickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.4);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const nx = dx / maxRadius;
    const nz = dy / maxRadius;
    setStickOffset({ x: dx, y: dy });
    stickVecRef.current = { x: nx, z: nz };
    const autoEdgeSprint = dist > maxRadius * 0.92;
    engineRef.current?.setVirtualInput(nx, nz, (sprintOverride ?? virtualSprint) || autoEdgeSprint);
  };

  const resetAnalogStick = () => {
    stickPointerIdRef.current = null;
    setStickOffset({ x: 0, y: 0 });
    stickVecRef.current = { x: 0, z: 0 };
    engineRef.current?.setVirtualInput(0, 0, virtualSprint);
  };

  const handleSprintHold = (active: boolean) => {
    setVirtualSprint(active);
    engineRef.current?.setVirtualInput(stickVecRef.current.x, stickVecRef.current.z, active);
  };

  const handlePauseToggle = () => {
    if (remoteContext || hud.phase === 'intro') return;
    const isPaused = hud.phase === 'paused';
    engineRef.current?.setPaused(!isPaused);
  };

  const handleResumeSecondHalf = () => {
    if (remoteContext) {
      remoteContext.resumeSecondHalf();
    } else {
      engineRef.current?.resumeSecondHalf();
    }
  };

  const handleSubstitute = (benchIdx: number) => {
    if (subsUsed >= 5 || !engineRef.current) return;
    const incoming = benchPlayers[benchIdx];
    const outgoing = activeStarters[selectedOutSlot];
    if (!incoming || !outgoing) return;

    const ok = engineRef.current.substitutePlayer(userSide, selectedOutSlot, incoming);
    if (!ok) return;

    setActiveStarters(engineRef.current.getActiveStarters(userSide));
    setBenchPlayers(engineRef.current.getBenchPlayers(userSide));
    setSubsOpen(false);
  };

  const formatClock = (m: number, s: number) =>
    `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

  const homeShootoutTakers = useMemo(() => {
    const engineTakers = engineRef.current?.getPenaltyTakers('home') ?? [];
    if (engineTakers.length > 0) return engineTakers;
    return (config.customHomeSquad ?? config.homeClub.squad)
      .filter((p) => p.position !== 'GOL')
      .slice(0, 6);
  }, [config.customHomeSquad, config.homeClub.squad, hud.phase]);

  const awayShootoutTakers = useMemo(() => {
    const engineTakers = engineRef.current?.getPenaltyTakers('away') ?? [];
    if (engineTakers.length > 0) return engineTakers;
    return (config.customAwaySquad ?? config.awayClub.squad)
      .filter((p) => p.position !== 'GOL')
      .slice(0, 6);
  }, [config.customAwaySquad, config.awayClub.squad, hud.phase]);

  const evaluateShootoutWinner = (
    nextHome: ('hit' | 'miss')[],
    nextAway: ('hit' | 'miss')[],
    lastTakerName?: string
  ) => {
    const hGoals = nextHome.filter((k) => k === 'hit').length;
    const aGoals = nextAway.filter((k) => k === 'hit').length;
    const hTaken = nextHome.length;
    const aTaken = nextAway.length;

    let winner: 'home' | 'away' | null = null;
    if (hTaken <= 5 && aTaken <= 5) {
      const hRem = 5 - hTaken;
      const aRem = 5 - aTaken;
      if (hGoals > aGoals + aRem) winner = 'home';
      else if (aGoals > hGoals + hRem) winner = 'away';
    } else if (hTaken === aTaken && hGoals !== aGoals) {
      winner = hGoals > aGoals ? 'home' : 'away';
    }

    if (winner) {
      const winGkList =
        winner === 'home'
          ? config.customHomeSquad ?? config.homeClub.squad
          : config.customAwaySquad ?? config.awayClub.squad;
      const heroGk = winGkList.find((p) => p.position === 'GOL')?.name;
      setShootoutWinnerDraft({
        winner,
        homeScore: hGoals,
        awayScore: aGoals,
        heroGkName: heroGk,
        decisiveTakerName: lastTakerName,
      });
    }
  };

  const handleShootoutAction = (choice: 'left' | 'center' | 'right') => {
    if (shootoutWinnerDraft) return;
    const aiDirPool: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
    const aiChoice = aiDirPool[Math.floor(Math.random() * aiDirPool.length)];
    const isUserKick = shootoutTurn === userSide;

    const takers = shootoutTurn === 'home' ? homeShootoutTakers : awayShootoutTakers;
    const kickIdx = shootoutTurn === 'home' ? shootoutHomeKicks.length : shootoutAwayKicks.length;
    const taker = takers[kickIdx % Math.max(1, takers.length)];
    const takerName = taker?.name ?? 'Cobrador';
    const takerSkill = taker?.shooting ?? 78;

    let scored = false;
    if (isUserKick) {
      const baseChance = choice === aiChoice ? 0.42 : 0.88;
      scored = Math.random() < Math.min(0.95, baseChance + (takerSkill - 75) * 0.005);
      setShootoutLastNote(
        scored
          ? `GOOOOL de ${takerName}! Bateu firme no canto ${
              choice === 'left' ? 'esquerdo' : choice === 'right' ? 'direito' : 'central'
            }!`
          : `DEFENDEU O GOLEIRO! ${takerName} parou na muralha adversária!`
      );
    } else {
      const saved = choice === aiChoice && Math.random() < 0.68;
      scored = !saved && Math.random() < Math.min(0.9, 0.78 + (takerSkill - 75) * 0.004);
      setShootoutLastNote(
        scored
          ? `Gol adversário de ${takerName}.`
          : `PEGOU! Grande defesa do seu goleiro na cobrança de ${takerName}!`
      );
    }

    const outcome: 'hit' | 'miss' = scored ? 'hit' : 'miss';
    const nextHome = shootoutTurn === 'home' ? [...shootoutHomeKicks, outcome] : shootoutHomeKicks;
    const nextAway = shootoutTurn === 'away' ? [...shootoutAwayKicks, outcome] : shootoutAwayKicks;

    setShootoutHomeKicks(nextHome);
    setShootoutAwayKicks(nextAway);
    setShootoutTurn(shootoutTurn === 'home' ? 'away' : 'home');
    evaluateShootoutWinner(nextHome, nextAway, scored ? takerName : undefined);
  };

  const stadiumLabel = config.customStadium?.name || config.homeClub.stadium;
  const tvProfile = BROADCAST_PROFILES[broadcastStyle];
  const homeAnthem = useMemo(() => getClubAnthem(config.homeClub), [config.homeClub]);
  const homeTorcida = useMemo(() => getClubTorcidaChant(config.homeClub), [config.homeClub]);
  const homeTorcidaPlaylist = useMemo(() => getClubTorcidaPlaylist(config.homeClub), [config.homeClub]);
  const awayTorcidaPlaylist = useMemo(() => getClubTorcidaPlaylist(config.awayClub), [config.awayClub]);
  const commentaryFeed = hud.commentaryFeed ?? [];
  const filteredCommentaryFeed = useMemo(
    () => commentaryFeed.filter((line) => matchesCommentaryFilter(line, commentaryFilter)),
    [commentaryFeed, commentaryFilter]
  );
  const latestCommentary = commentaryFeed[0];
  const latestCommentaryId = latestCommentary?.id;

  useEffect(() => {
    if (!latestCommentary) return;
    setActiveSubtitle(latestCommentary);
    if (
      hapticsEnabled &&
      (activeDeviceProfile === 'console' || connectedGamepadName) &&
      lastRumbledEventIdRef.current !== latestCommentary.id
    ) {
      lastRumbledEventIdRef.current = latestCommentary.id;
      const rumbleSpec =
        latestCommentary.type === 'goal'
          ? { duration: 420, strong: 0.9, weak: 0.65, vib: [140, 50, 180] }
          : latestCommentary.type === 'shot' ||
            latestCommentary.type === 'shot_on_target' ||
            latestCommentary.type === 'save'
          ? { duration: 150, strong: 0.48, weak: 0.35, vib: [70] }
          : latestCommentary.type === 'foul' ||
            latestCommentary.type === 'yellow_card' ||
            latestCommentary.type === 'red_card'
          ? { duration: 130, strong: 0.35, weak: 0.25, vib: [45, 30, 45] }
          : null;
      if (rumbleSpec) {
        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(rumbleSpec.vib);
          }
          const pads = navigator.getGamepads?.() ?? [];
          for (const pad of pads) {
            const actuator = (
              pad as Gamepad & {
                vibrationActuator?: {
                  playEffect?: (
                    type: string,
                    params: {
                      duration: number;
                      strongMagnitude: number;
                      weakMagnitude: number;
                    }
                  ) => Promise<void>;
                };
              }
            )?.vibrationActuator;
            actuator?.playEffect?.('dual-rumble', {
              duration: rumbleSpec.duration,
              strongMagnitude: rumbleSpec.strong,
              weakMagnitude: rumbleSpec.weak,
            });
          }
        } catch {
          // ignore unsupported vibration APIs
        }
      }
    }
    const timer = window.setTimeout(() => {
      setActiveSubtitle((curr) => (curr?.id === latestCommentary.id ? null : curr));
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [latestCommentaryId, latestCommentary, hapticsEnabled, activeDeviceProfile, connectedGamepadName]);

  // Real Physical Gamepad API Polling (DualSense / Xbox Series X / Switch Pro & Joy-Con)
  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let rafId = 0;
    const prevButtons: Record<number, boolean> = {};
    let wasShooting = false;
    let wasGamepadShielding = false;

    const refreshConnectedLabel = () => {
      const pads = navigator.getGamepads?.() ?? [];
      const activePad = Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected));
      setConnectedGamepadName(activePad ? activePad.id.slice(0, 28) : null);
    };
    refreshConnectedLabel();
    window.addEventListener('gamepadconnected', refreshConnectedLabel);
    window.addEventListener('gamepaddisconnected', refreshConnectedLabel);

    const poll = () => {
      const pads = navigator.getGamepads?.() ?? [];
      const pad = Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected));
      const engine = engineRef.current;

      if (pad && engine && !controlsOpen) {
        const axX = Math.abs(pad.axes[0] ?? 0) > 0.16 ? pad.axes[0] : 0;
        const axZ = Math.abs(pad.axes[1] ?? 0) > 0.16 ? pad.axes[1] : 0;
        const dpadX = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
        const dpadZ = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
        const moveX = Math.abs(axX) > 0.16 ? axX : dpadX * 0.85;
        const moveZ = Math.abs(axZ) > 0.16 ? axZ : dpadZ * 0.85;
        const sprint = Boolean(pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.35);

        if (Math.hypot(moveX, moveZ) > 0.05 || sprint || gamepadActiveRef.current) {
          engine.setVirtualInput(moveX, moveZ, sprint);
          gamepadActiveRef.current = Math.hypot(moveX, moveZ) > 0.05 || sprint;
        }

        const isPressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const justPressed = (idx: number) => isPressed(idx) && !prevButtons[idx];

        // Pass (✕ / A)
        if (justPressed(0)) engine.triggerPassOrSwitch();
        // Through / Tackle (△ / Y)
        if (justPressed(3)) engine.triggerThroughBall();
        // Switch Player (L1 / LB)
        if (justPressed(4)) engine.switchActivePlayer();
        // Ball Trap / Dominar (R1 / RB tap without shooting)
        if (justPressed(5) && !isPressed(2)) engine.triggerBallTrap();
        // Skill Move (◯ / B or R3)
        if (justPressed(1) || justPressed(11)) engine.triggerSkillMove();

        // Shield Ball (L2 / LT)
        const shieldDown = Boolean(pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.35);
        if (shieldDown || wasGamepadShielding) {
          engine.setShielding(shieldDown);
          wasGamepadShielding = shieldDown;
        }
        // Body Duel (L3 click)
        if (justPressed(10)) engine.triggerBodyDuel();

        // Finesse Shot (R1+▢ / RB+X) or Normal Shot Charge/Release (▢ / X)
        const shootDown = isPressed(2);
        if (shootDown && !wasShooting) {
          if (isPressed(5)) {
            engine.triggerFinesseShot();
          } else {
            engine.startChargingShot();
          }
          wasShooting = true;
        } else if (!shootDown && wasShooting) {
          engine.releaseShotCharge();
          wasShooting = false;
        }

        // D-Pad Left/Right quick tactical mentality cycle when not pressing stick
        if (justPressed(12) && Math.hypot(axX, axZ) < 0.2) engine.setHomeMentality('attacking');
        if (justPressed(13) && Math.hypot(axX, axZ) < 0.2) engine.setHomeMentality('defensive');

        // Start button toggles pause
        if (justPressed(9)) handlePauseToggle();

        pad.buttons.forEach((b, i) => {
          prevButtons[i] = Boolean(b?.pressed);
        });
      }
      rafId = window.requestAnimationFrame(poll);
    };
    rafId = window.requestAnimationFrame(poll);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', refreshConnectedLabel);
      window.removeEventListener('gamepaddisconnected', refreshConnectedLabel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlsOpen]);
  const analogSizeClass =
    analogSettings.size === 'sm'
      ? 'w-24 h-24 sm:w-28 sm:h-28'
      : analogSettings.size === 'lg'
      ? 'w-32 h-32 sm:w-40 sm:h-40'
      : 'w-28 h-28 sm:w-32 sm:h-32';
  const knobSizeClass =
    analogSettings.size === 'sm'
      ? 'w-10 h-10 sm:w-12 sm:h-12'
      : analogSettings.size === 'lg'
      ? 'w-14 h-14 sm:w-16 sm:h-16'
      : 'w-12 h-12 sm:w-14 sm:h-14';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#050907] select-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Broadcast Lens Optical Vignette (Hyper-Real mode) */}
      {hyperRealQuality && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 62%, rgba(2,6,12,0.42) 100%)',
          }}
        />
      )}

      {/* Broadcast TV Top-Left Scoreboard Bug (zero backdrop-filter, TV Aberta vs PPV themes) */}
      {!cleanScreenMode && (
        <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1.5">
        {(() => {
          const periodLabel = hud.extraTime
            ? 'PRORR'
            : hud.phase === 'intro'
            ? 'PRÉ'
            : hud.half === 1
            ? '1ºT'
            : '2ºT';
          const clockStr = formatClock(hud.clockMinutes, hud.clockSeconds);
          const hasStoppage =
            ((hud.half === 1 && hud.clockMinutes >= 43) || (hud.half === 2 && hud.clockMinutes >= 88)) &&
            (hud.addedTimeMinutes ?? 0) > 0;
          const isOpenTv =
            tvProfile.surfaceVariant === 'tv_aberta_classic' ||
            tvProfile.surfaceVariant === 'tv_aberta_retro';
          const isPpvUltraOrNoir =
            tvProfile.surfaceVariant === 'ppv_ultra' ||
            tvProfile.surfaceVariant === 'ppv_noir';

          if (isOpenTv) {
            return (
              <div
                className="flex items-stretch rounded-md overflow-hidden shadow-xl border"
                style={{
                  backgroundColor: tvProfile.headerBg,
                  borderColor: tvProfile.borderColor,
                  boxShadow: `0 6px 20px rgba(0,0,0,0.35), inset 0 -3px 0 ${tvProfile.accentBg}`,
                }}
              >
                {/* Open TV Network Ribbon */}
                <div
                  className="px-2.5 flex flex-col items-center justify-center text-[10px] font-black tracking-wider uppercase leading-tight whitespace-nowrap"
                  style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
                >
                  <span>{tvProfile.badgeText}</span>
                </div>

                {/* Home Team */}
                <div className="flex items-center gap-2 pl-2.5 pr-2 py-1.5">
                  <span
                    className="w-1 h-5 rounded-full shrink-0"
                    style={{ backgroundColor: config.homeClub.colors.primary }}
                  />
                  <ClubCrest club={config.homeClub} size={22} />
                  <span
                    className="font-display font-extrabold text-base tracking-wide whitespace-nowrap"
                    style={{ color: tvProfile.panelText }}
                  >
                    {config.homeClub.shortName}
                  </span>
                </div>

                {/* Open-TV High-Contrast Central Score Box */}
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 font-mono-tabular font-black text-lg"
                  style={{ backgroundColor: tvProfile.clockBg, color: tvProfile.clockText }}
                >
                  <span>{hud.homeGoals}</span>
                  <span className="text-xs font-bold opacity-75" style={{ color: tvProfile.clockSubText }}>
                    ×
                  </span>
                  <span>{hud.awayGoals}</span>
                </div>

                {/* Away Team */}
                <div className="flex items-center gap-2 pl-2 pr-2.5 py-1.5">
                  <span
                    className="font-display font-extrabold text-base tracking-wide whitespace-nowrap"
                    style={{ color: tvProfile.panelText }}
                  >
                    {config.awayClub.shortName}
                  </span>
                  <ClubCrest club={config.awayClub} size={22} />
                  <span
                    className="w-1 h-5 rounded-full shrink-0"
                    style={{ backgroundColor: config.awayClub.colors.primary }}
                  />
                </div>

                {/* Classic Rectangular Broadcast Clock */}
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 font-mono-tabular font-extrabold text-sm border-l"
                  style={{
                    backgroundColor: tvProfile.clockBg,
                    color: tvProfile.clockText,
                    borderColor: tvProfile.borderColor,
                  }}
                >
                  <span style={{ color: tvProfile.clockSubText }}>{periodLabel}</span>
                  <span>{clockStr}</span>
                  {hasStoppage && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-black leading-none"
                      style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
                    >
                      +{hud.addedTimeMinutes}&apos;
                    </span>
                  )}
                </div>
              </div>
            );
          }

          if (isPpvUltraOrNoir) {
            return (
              <div
                className="flex items-stretch rounded-md overflow-hidden shadow-2xl border"
                style={{
                  backgroundColor: tvProfile.headerBg,
                  borderColor: tvProfile.borderColor,
                }}
              >
                {/* PPV Channel Badge */}
                <div
                  className="px-2.5 flex items-center text-[10px] font-black tracking-widest uppercase whitespace-nowrap"
                  style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
                >
                  {tvProfile.badgeText}
                </div>

                {/* Home Team Block with Club Accent Flank */}
                <div
                  className="relative flex items-center gap-2 px-3 py-1.5 border-r border-white/10"
                  style={{ backgroundColor: tvProfile.secondaryBg }}
                >
                  <span
                    className="w-1.5 h-6 rounded-sm shrink-0"
                    style={{ backgroundColor: config.homeClub.colors.primary }}
                  />
                  <ClubCrest club={config.homeClub} size={22} />
                  <span
                    className="font-display font-bold text-base tracking-wide whitespace-nowrap"
                    style={{ color: tvProfile.panelText }}
                  >
                    {config.homeClub.shortName}
                  </span>
                </div>

                {/* Raised PPV Score Capsule */}
                <div
                  className="flex items-center gap-2 px-3 py-1.5 font-mono-tabular font-black text-lg border-r border-white/10"
                  style={{ backgroundColor: tvProfile.clockBg, color: tvProfile.clockText }}
                >
                  <span>{hud.homeGoals}</span>
                  <span className="text-xs font-extrabold" style={{ color: tvProfile.clockSubText }}>
                    -
                  </span>
                  <span>{hud.awayGoals}</span>
                </div>

                {/* Away Team Block with Club Accent Flank */}
                <div
                  className="relative flex items-center gap-2 px-3 py-1.5 border-r border-white/10"
                  style={{ backgroundColor: tvProfile.secondaryBg }}
                >
                  <span
                    className="font-display font-bold text-base tracking-wide whitespace-nowrap"
                    style={{ color: tvProfile.panelText }}
                  >
                    {config.awayClub.shortName}
                  </span>
                  <ClubCrest club={config.awayClub} size={22} />
                  <span
                    className="w-1.5 h-6 rounded-sm shrink-0"
                    style={{ backgroundColor: config.awayClub.colors.primary }}
                  />
                </div>

                {/* Segmented PPV Clock */}
                <div
                  className="flex items-center gap-2 px-3 py-1.5 font-mono-tabular font-bold text-sm"
                  style={{ backgroundColor: tvProfile.clockBg, color: tvProfile.clockText }}
                >
                  <span style={{ color: tvProfile.clockSubText }}>{periodLabel}</span>
                  <span>{clockStr}</span>
                  {hasStoppage && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-black leading-none"
                      style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
                    >
                      +{hud.addedTimeMinutes}&apos;
                    </span>
                  )}
                </div>
              </div>
            );
          }

          /* Premiere PPV / SporTV Cable / Live Stream BR */
          return (
            <div
              className="flex items-stretch rounded-md overflow-hidden border shadow-lg"
              style={{
                backgroundColor: tvProfile.headerBg,
                borderColor: tvProfile.borderColor,
              }}
            >
              {/* Broadcast Network Badge */}
              <div
                className="px-2.5 flex items-center text-[11px] font-extrabold tracking-wider uppercase whitespace-nowrap"
                style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
              >
                {tvProfile.badgeText}
              </div>

              {/* Home Team */}
              <div className="flex items-center gap-2 px-3 py-1.5 border-r border-white/10">
                <span
                  className="w-1 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: config.homeClub.colors.primary }}
                />
                <ClubCrest club={config.homeClub} size={22} />
                <span
                  className="font-display font-bold text-base tracking-wide whitespace-nowrap"
                  style={{ color: tvProfile.panelText }}
                >
                  {config.homeClub.shortName}
                </span>
                <span
                  className="font-mono-tabular font-bold text-lg ml-1"
                  style={{ color: tvProfile.panelText }}
                >
                  {hud.homeGoals}
                </span>
              </div>

              {/* Away Team */}
              <div className="flex items-center gap-2 px-3 py-1.5 border-r border-white/10">
                <span
                  className="font-mono-tabular font-bold text-lg mr-1"
                  style={{ color: tvProfile.panelText }}
                >
                  {hud.awayGoals}
                </span>
                <span
                  className="font-display font-bold text-base tracking-wide whitespace-nowrap"
                  style={{ color: tvProfile.panelText }}
                >
                  {config.awayClub.shortName}
                </span>
                <ClubCrest club={config.awayClub} size={22} />
                <span
                  className="w-1 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: config.awayClub.colors.primary }}
                />
              </div>

              {/* Match Clock + Stoppage Time */}
              <div
                className="flex items-center gap-2 px-3 py-1.5 font-mono-tabular font-bold text-sm"
                style={{ backgroundColor: tvProfile.clockBg, color: tvProfile.clockText }}
              >
                <span style={{ color: tvProfile.clockSubText }}>{periodLabel}</span>
                <span>{clockStr}</span>
                {hasStoppage && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-black leading-none"
                    style={{ backgroundColor: tvProfile.accentBg, color: tvProfile.accentText }}
                  >
                    +{hud.addedTimeMinutes}&apos;
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {/* Active Player & Stadium Line (hidden in scoreboard-only live match mode) */}
        {showFullHud && (
        <div className="flex items-center gap-2.5 text-[11px] text-slate-200/95 pl-1 drop-shadow">
          <PlayerAvatarPhoto
            name={hud.activePlayerName}
            clubName={userClub.name}
            number={hud.activePlayerNumber}
            primaryColor={userClub.colors.primary}
            size="sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            {isSimMode && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[10px] tracking-wider uppercase">
                SIMULAÇÃO {simSpeed}x
              </span>
            )}
            <span className="font-bold text-amber-300">
              #{hud.activePlayerNumber} {hud.activePlayerName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{stadiumLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300 font-medium">{config.competition.shortName}</span>
            {hud.weather === 'rain' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300 font-semibold inline-flex items-center gap-1">
                  <CloudRain className="w-3 h-3" /> Chuva
                </span>
              </>
            )}
            {hud.weather === 'hot' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold inline-flex items-center gap-1">
                  <Sun className="w-3 h-3" /> Calor
                </span>
              </>
            )}
            {remoteContext && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300 font-semibold">
                  Online ({remoteContext.side === 'home' ? 'Mandante' : 'Visitante'})
                </span>
              </>
            )}
          </div>
        </div>
        )}

        {/* Live Match Commentary Ticker + Expandable Real-Time Feed */}
        {showFullHud && latestCommentary && hud.phase !== 'intro' && (
          <div className="pointer-events-auto max-w-lg w-[90vw] sm:w-[430px] mt-0.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setCommentaryOpen((v) => !v)}
              title="Abrir ou recolher feed minuto a minuto (Lance a Lance)"
              className="w-full text-left px-3 py-1.5 rounded-md bg-[#09110e]/95 hover:bg-[#0f1b16] border border-white/15 text-xs text-slate-100 shadow flex items-start justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="flex items-start gap-2 min-w-0">
                {hud.narratorSpeaking && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 shrink-0 mt-0.5"
                    title="Narração por voz sintética ativa"
                  >
                    <Mic className="w-3 h-3" />
                    VOZ
                  </span>
                )}
                <div className="min-w-0 leading-snug">
                  <span
                    className="font-mono-tabular font-bold mr-1.5"
                    style={{ color: tvProfile.accentBg }}
                  >
                    {latestCommentary.clockLabel ?? `${latestCommentary.minute}'`}
                  </span>
                  {getCommentaryEventMeta(latestCommentary.type).cardColor && (
                    <span
                      aria-hidden="true"
                      className={`inline-block w-2 h-2.5 rounded-[1px] mr-1 align-middle ${
                        getCommentaryEventMeta(latestCommentary.type).cardColor === 'yellow'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                    />
                  )}
                  <span className={`font-bold mr-1.5 ${getCommentaryEventMeta(latestCommentary.type).textClass}`}>
                    {getCommentaryEventMeta(latestCommentary.type).label}
                  </span>
                  <span aria-hidden="true" className="text-slate-500 mr-1.5">
                    ·
                  </span>
                  <span>{latestCommentary.text}</span>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-slate-300 bg-white/8 px-1.5 py-0.5 rounded mt-0.5 whitespace-nowrap">
                {commentaryFeed.length}
                {commentaryOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </span>
            </button>

            {commentaryOpen && hud.phase !== 'halftime' && hud.phase !== 'fulltime' && hud.phase !== 'paused' && (
              <div className="rounded-lg bg-[#070f0c]/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[42vh]">
                {/* Duration & Live Game-State Strip */}
                <div className="px-3 py-2 border-b border-white/10 bg-[#0b1612] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Lance a Lance · Tempo Real</span>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-300 flex items-center gap-2">
                    <span>
                      Posse {hud.stats.homePossession}%-{hud.stats.awayPossession}%
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      |
                    </span>
                    <span>
                      Chutes {hud.stats.homeShots}-{hud.stats.awayShots}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      |
                    </span>
                    <span>
                      Faltas {hud.stats.homeFouls ?? 0}-{hud.stats.awayFouls ?? 0}
                    </span>
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div className="px-2.5 py-1.5 border-b border-white/10 flex items-center justify-between gap-1.5 bg-[#09120f]">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', 'Todos'],
                        ['chances', 'Chutes & Gols'],
                        ['discipline', 'Faltas & Cartões'],
                      ] as [CommentaryFilter, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCommentaryFilter(id)}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                          commentaryFilter === id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/6 text-slate-300 hover:bg-white/12'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] font-mono-tabular text-slate-400">
                    {Math.round((config.halfDurationSeconds * 2) / 60 * 10) / 10}m partida
                  </span>
                </div>

                {/* Scrollable Chronological Feed */}
                <div className="flex-1 overflow-y-auto divide-y divide-white/8">
                  {filteredCommentaryFeed.length === 0 ? (
                    <div className="px-3 py-5 text-center text-xs text-slate-400">
                      Nenhum lance registrado nesta categoria até agora.
                    </div>
                  ) : (
                    filteredCommentaryFeed.map((item, idx) => {
                      const meta = getCommentaryEventMeta(item.type);
                      return (
                        <div
                          key={item.id}
                          className={`px-3 py-2 text-xs leading-snug ${
                            idx === 0 && commentaryFilter === 'all' ? 'bg-white/[0.04]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="font-mono-tabular font-bold text-[11px]"
                                style={{ color: tvProfile.accentBg }}
                              >
                                {item.clockLabel ?? `${item.minute}'`}
                              </span>
                              {item.type === 'goal' && <Trophy className="w-3 h-3 text-amber-300 shrink-0" />}
                              {item.type === 'shot_on_target' && <Target className="w-3 h-3 text-emerald-300 shrink-0" />}
                              {item.type === 'foul' && <AlertTriangle className="w-3 h-3 text-orange-300 shrink-0" />}
                              {meta.cardColor && (
                                <span
                                  aria-hidden="true"
                                  className={`inline-block w-2 h-3 rounded-[1px] shrink-0 ${
                                    meta.cardColor === 'yellow' ? 'bg-amber-400' : 'bg-rose-500'
                                  }`}
                                />
                              )}
                              <span className={`text-[10px] font-extrabold tracking-wide ${meta.textClass}`}>
                                {meta.label}
                              </span>
                              {item.teamShort && (
                                <span className="text-[10px] font-semibold text-slate-300 truncate">
                                  · {item.teamShort}
                                </span>
                              )}
                            </div>
                            {item.gameStateLabel && (
                              <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                                {item.gameStateLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] sm:text-xs text-slate-100">{item.text}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Active Crowd Chant / Anthem Toast */}
        {showFullHud && hud.activeChantTitle && (
          <div
            className={`max-w-md px-3 py-1.5 rounded-md border text-[11px] font-semibold flex items-center gap-2 shadow ${
              hud.activeChantSituation === 'gol'
                ? 'bg-amber-950/95 border-amber-400/55 text-amber-100'
                : hud.activeChantSituation === 'pressao'
                ? 'bg-orange-950/95 border-orange-400/55 text-orange-100'
                : 'bg-emerald-950/95 border-emerald-400/40 text-emerald-200'
            }`}
          >
            <Music
              className={`w-3.5 h-3.5 shrink-0 ${
                hud.activeChantSituation === 'gol'
                  ? 'text-amber-300'
                  : hud.activeChantSituation === 'pressao'
                  ? 'text-orange-300'
                  : 'text-amber-400'
              }`}
            />
            <span>
              {hud.activeChantSituation === 'gol'
                ? 'Cântico de Gol: '
                : hud.activeChantSituation === 'pressao'
                ? 'Pressão na Arquibancada: '
                : 'Torcida Cantando: '}
              {hud.activeChantTitle}
            </span>
          </div>
        )}

        {/* Live Non-Blocking Tutorial Checklist HUD */}
        {!remoteContext && hud.phase !== 'intro' && (
          <MatchTutorialDock
            visible={tutorialDockOpen}
            onDismiss={() => {
              markTutorialSeen();
              setTutorialDockOpen(false);
            }}
            onOpenFullModal={() => setTutorialModalOpen(true)}
            deviceProfile={activeDeviceProfile}
            bindings={controlBindings}
            consoleScheme={consoleScheme}
            completedActions={completedTutorialActions}
          />
        )}
      </div>
      )}

      {/* Always-Visible Compact Top-Right Bar when full HUD toolbar is collapsed */}
      {!cleanScreenMode && !showFullHud && hud.phase !== 'intro' && !preGameDrawerOpen && (
        <div className="absolute top-4 right-4 z-10 flex flex-wrap items-center justify-end gap-2">
          {!remoteContext && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setTutorialModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
                title="Abrir Tutorial Interativo e Comandos"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Tutorial
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCelebrationPickerOpen((v) => !v);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  celebrationPickerOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold'
                    : 'bg-[#09110e]/95 hover:bg-[#13221c] border-amber-400/35 text-amber-300'
                }`}
                title="Escolher comemoração ao fazer gol"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Comemoração</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handlePauseToggle();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                title="Pausar / Retomar partida (ESC)"
              >
                {hud.phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setTorcidaOpen(false);
              setAnthemPanelOpen((v) => !v);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              anthemPanelOpen
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-extrabold'
                : 'bg-[#09110e]/95 hover:bg-[#13221c] border-emerald-500/35 text-emerald-300'
            }`}
            title="Abrir Painel de Áudio Imersivo (Hinos Oficiais)"
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Hinos 3D</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setControlsOpen(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-sky-400/35 text-xs font-semibold text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
            title="Configurar teclas e analógico"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Controles</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowFullHud(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            title="Expandir menu completo da partida"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Menu HUD</span>
          </button>
        </div>
      )}

      {/* Restore HUD Floating Button when Tela Limpa is active */}
      {cleanScreenMode && hud.phase !== 'intro' && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            handleToggleCleanScreen();
          }}
          className="absolute top-4 right-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09110e]/85 hover:bg-[#13221c] border border-white/20 text-xs font-semibold text-slate-100 cursor-pointer shadow-lg"
          title="Restaurar placar, radar e indicadores no campo"
        >
          <Eye className="w-3.5 h-3.5 text-emerald-400" />
          Mostrar HUD
        </button>
      )}

      {/* Top-Right Compact Controls (only when full HUD is toggled on or during Pre-Game Intro) */}
      {!cleanScreenMode && (showFullHud || hud.phase === 'intro' || preGameDrawerOpen) && (
      <div className="absolute top-4 right-4 z-10 flex flex-wrap items-center justify-end gap-2">
        {/* Broadcast Style Selector (TV Aberta vs Pay-Per-View & Streaming) */}
        <div className="hidden lg:flex items-center gap-1 px-2 py-1 rounded-md bg-[#09110e]/95 border border-white/15">
          <Tv className="w-3.5 h-3.5 text-amber-400 mr-1 shrink-0" />
          {BROADCAST_KEYS.map((key, idx) => {
            const prof = BROADCAST_PROFILES[key];
            const active = broadcastStyle === key;
            const showGroupSep = idx === 2 || idx === 5;
            return (
              <React.Fragment key={key}>
                {showGroupSep && <span className="w-px h-3.5 bg-white/15 mx-0.5 shrink-0" />}
                <button
                  type="button"
                  onClick={() => handleBroadcastChange(key)}
                  title={`${prof.category}: ${prof.name}`}
                  className={`px-2 py-1 rounded text-[10px] font-extrabold uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-slate-950' : 'text-slate-300 hover:bg-white/10'
                  }`}
                  style={active ? { backgroundColor: prof.accentBg, color: prof.accentText } : undefined}
                >
                  {prof.shortLabel}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {!remoteContext && hud.phase !== 'intro' && (
          <>
            {/* Simulation Mode Toggle & Speed Selector */}
            <div className="flex items-center rounded-md bg-[#09110e]/95 border border-white/15 overflow-hidden">
              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.setSimulationMode(!isSimMode);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  isSimMode
                    ? 'bg-amber-400 text-slate-950 font-extrabold'
                    : 'text-slate-200 hover:bg-[#13221c]'
                }`}
                title="Alternar entre Controle Manual e Modo Simulação (IA + Técnico)"
              >
                <Cpu className="w-3.5 h-3.5" />
                {isSimMode ? 'Simulação ON' : 'Simular'}
              </button>
              {isSimMode && (
                <div className="flex items-center border-l border-white/15 px-1 gap-0.5">
                  <Gauge className="w-3 h-3 text-amber-300 mx-1" />
                  {([1, 2, 4] as const).map((spd) => (
                    <button
                      key={spd}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        engineRef.current?.setSimSpeed(spd);
                      }}
                      className={`px-1.5 py-1 rounded text-[11px] font-mono-tabular font-bold cursor-pointer ${
                        simSpeed === spd
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setSubsOpen(false);
                setTorcidaOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                torcidaOpen
                  ? 'bg-orange-500 text-slate-950 border-orange-400 font-extrabold'
                  : 'bg-[#09110e]/95 hover:bg-[#13221c] border-orange-400/40 text-orange-300'
              }`}
              title={`Canções da ${homeTorcida.torcidaName} e torcida visitante`}
            >
              <Flame className="w-3.5 h-3.5" />
              Torcida
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setTorcidaOpen(false);
                setAnthemPanelOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                anthemPanelOpen
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-extrabold'
                  : 'bg-[#09110e]/95 hover:bg-[#13221c] border-emerald-500/35 text-emerald-300'
              }`}
              title="Abrir Painel de Áudio Imersivo (Hinos Oficiais dos Clubes)"
            >
              <Music className="w-3.5 h-3.5" />
              Hinos 3D
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setTorcidaOpen(false);
                setAnthemsTab('nacional');
                setAnthemsOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-amber-400/35 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
              title="Hinos e Torcidas Organizadas do Brasil"
            >
              <Music className="w-3.5 h-3.5" />
              Hinos &amp; Torcidas
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setPreGameDrawerOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              title="Visualizar escalações iniciais e formações táticas"
            >
              <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />
              Pré-Jogo
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setCommentaryOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                commentaryOpen
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-extrabold'
                  : 'bg-[#09110e]/95 hover:bg-[#13221c] border-white/15 text-slate-100'
              }`}
              title="Exibir ou ocultar feed de comentários minuto a minuto"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Lance a Lance
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                setTorcidaOpen(false);
                setSubsOpen((v) => !v);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-sky-400" />
              Subs ({5 - subsUsed})
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setCelebrationPickerOpen((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                celebrationPickerOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold'
                  : 'bg-[#09110e]/95 hover:bg-[#13221c] border-amber-400/35 text-amber-300'
              }`}
              title="Escolher comemoração e danças virais ao fazer gol (ex: Passinho do Jamal)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {selectedCelebration === 'auto'
                ? 'Comemoração'
                : CELEBRATION_CATALOG.find((c) => c.id === selectedCelebration)?.label ?? 'Comemoração'}
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur();
                handlePauseToggle();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              {hud.phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {hud.phase === 'paused' ? 'Retomar' : 'Pausar'}
            </button>
          </>
        )}

        {/* Platform / Device Control Layout Selector */}
        {!remoteContext && (
          <div className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-[#09110e]/95 border border-white/15">
            {(
              [
                ['desktop', Monitor, 'PC'],
                ['console', Gamepad2, 'Console'],
                ['mobile', Smartphone, 'Celular'],
                ['tablet', Tablet, 'Tablet'],
              ] as const
            ).map(([pid, PIcon, plabel]) => {
              const active = activeDeviceProfile === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleSelectDeviceProfile(pid);
                  }}
                  title={`Layout de controles: ${plabel}`}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <PIcon className="w-3 h-3" />
                  <span className="hidden sm:inline">{plabel}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setTutorialModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-xs font-extrabold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
          title="Abrir Tutorial Interativo e Guia de Jogadas"
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Tutorial
        </button>

        <button
          onClick={(e) => {
            e.currentTarget.blur();
            setControlsOpen(true);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-sky-400/35 text-xs font-semibold text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
          title="Remapear teclas, configurar analógico virtual e voz do narrador"
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          Controles
        </button>

        {hud.phase !== 'intro' && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleCleanScreen();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-[#13221c] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            title="Modo Tela Limpa (oculta HUD, radar e indicadores de campo estilo transmissão de TV)"
          >
            <EyeOff className="w-3.5 h-3.5 text-amber-300" />
            Tela Limpa
          </button>
        )}

        <button
          onClick={() => onExit()}
          className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#09110e]/95 hover:bg-rose-950/90 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair
        </button>
      </div>
      )}

      {/* Pre-Match Lineups & Tactical Formations Component (Pré-Jogo) */}
      {(hud.phase === 'intro' || preGameDrawerOpen) && !anthemsOpen && !controlsOpen && (
        <PreGameOverlay
          homeClub={config.homeClub}
          awayClub={config.awayClub}
          homeKit={config.homeKit || 'home'}
          awayKit={config.awayKit || 'away'}
          homeStarters={
            userSide === 'home'
              ? activeStarters
              : (config.customHomeSquad ?? config.homeClub.squad).slice(0, 11)
          }
          awayStarters={
            userSide === 'away'
              ? activeStarters
              : (config.customAwaySquad ?? config.awayClub.squad).slice(0, 11)
          }
          homeTactics={
            userSide === 'home'
              ? { ...homeTactics, mentality: hud.homeMentality }
              : awayTactics
          }
          awayTactics={
            userSide === 'away'
              ? { ...homeTactics, mentality: hud.homeMentality }
              : awayTactics
          }
          competition={config.competition}
          stadiumName={stadiumLabel}
          tvProfile={tvProfile}
          homeAnthem={homeAnthem}
          isIntroPhase={hud.phase === 'intro'}
          introSecondsLeft={hud.introSecondsLeft ?? 14}
          introHeld={Boolean(hud.introHeld)}
          canEditHomeFormation={!remoteContext && hud.phase === 'intro'}
          onChangeHomeFormation={(formation: FormationId) => {
            const nextTactics: TeamTactics = { ...homeTactics, formation };
            setHomeTactics(nextTactics);
            engineRef.current?.setHomeTactics(nextTactics);
            engineRef.current?.setIntroHold(true);
          }}
          onToggleHold={() => engineRef.current?.setIntroHold(!hud.introHeld)}
          onStartMatch={() => {
            setPreGameDrawerOpen(false);
            engineRef.current?.skipIntro();
          }}
          onClosePreview={() => setPreGameDrawerOpen(false)}
          onPlayNationalAnthem={() => engineRef.current?.triggerNationalAnthem()}
          onPlayStateAnthem={() => engineRef.current?.triggerStateAnthem(config.homeClub.state)}
          onPlayClubAnthem={() => engineRef.current?.triggerClubAnthem(userSide)}
          onPlayAnthem={(anthem, side) => engineRef.current?.playAnthem(anthem, side)}
          onOpenAllAnthems={() => {
            setAnthemsTab('clube');
            setAnthemsOpen(true);
          }}
          onOpenFirstPerson={(mode) => {
            engineRef.current?.setIntroHold(true);
            setPovMode(mode);
            setPovOpen(true);
          }}
        />
      )}

      {/* Floating Immersive Club Anthem Audio Panel (3D Match Mode) */}
      {anthemPanelOpen && hud.phase !== 'intro' && !preGameDrawerOpen && !anthemsOpen && !controlsOpen && (
        <div className="absolute top-16 right-4 z-30">
          <ImmersiveAnthemPanel
            homeClub={config.homeClub}
            awayClub={config.awayClub}
            contextLabel={`${stadiumLabel} · Partida 3D`}
            variant="floating"
            onPlayAnthem={(anthem, side) => engineRef.current?.playAnthem(anthem, side)}
            onOpenFullCatalog={() => {
              setAnthemPanelOpen(false);
              setAnthemsTab('clube');
              setAnthemsOpen(true);
            }}
            onClose={() => setAnthemPanelOpen(false)}
          />
        </div>
      )}

      {/* Canções das Torcidas Organizadas Drawer (Live Match Selector) */}
      {torcidaOpen && !remoteContext && (
        <div className="absolute top-16 right-4 z-30 w-96 max-w-[92vw] max-h-[75vh] flex flex-col rounded-xl bg-[#09120f] border border-orange-400/35 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3 gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold uppercase text-orange-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                Canções das Torcidas Organizadas
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Coloque sua torcida para cantar ao vivo no estádio
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {hud.activeChantTitle && (
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.stopCrowdAudio();
                    setActiveMatchChantId(null);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-[10px] font-bold text-rose-200 cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  Parar
                </button>
              )}
              <button
                type="button"
                onClick={() => setTorcidaOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1"
                aria-label="Fechar seleção de cânticos"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
            {(
              [
                { side: 'home' as const, club: config.homeClub, playlist: homeTorcidaPlaylist },
                { side: 'away' as const, club: config.awayClub, playlist: awayTorcidaPlaylist },
              ] as const
            ).map(({ side, club, playlist }) => (
              <div key={side} className="space-y-2">
                <div className="flex items-center gap-2">
                  <ClubCrest club={club} size={20} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {playlist.torcidaName}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {club.shortName} · {side === 'home' ? 'Mandante' : 'Visitante'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {playlist.songs.map((song: ClubTorcidaSong) => {
                    const keyId = `${side}:${song.id}`;
                    const isPlaying = activeMatchChantId === keyId && Boolean(hud.activeChantTitle);
                    return (
                      <button
                        key={keyId}
                        type="button"
                        onClick={() => {
                          if (isPlaying) {
                            engineRef.current?.stopCrowdAudio();
                            setActiveMatchChantId(null);
                          } else {
                            setActiveMatchChantId(keyId);
                            engineRef.current?.triggerTorcidaChant(side, song, club);
                          }
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isPlaying
                            ? 'bg-orange-500/20 border-orange-400/65'
                            : 'bg-white/5 hover:bg-orange-500/12 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {song.situation === 'gol' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[9px] font-extrabold uppercase shrink-0">
                                Gol
                              </span>
                            )}
                            {song.situation === 'pressao' && (
                              <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/45 text-orange-200 text-[9px] font-extrabold uppercase shrink-0">
                                Pressão
                              </span>
                            )}
                            <span className="text-xs font-bold text-white truncate">
                              {song.title}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 whitespace-nowrap ${
                              isPlaying
                                ? 'bg-rose-500 text-white'
                                : song.situation === 'gol'
                                ? 'bg-amber-400 text-slate-950'
                                : song.situation === 'pressao'
                                ? 'bg-orange-400 text-slate-950'
                                : song.audioKey
                                ? 'bg-orange-500 text-slate-950'
                                : 'bg-emerald-500 text-slate-950'
                            }`}
                          >
                            {isPlaying ? 'Parar' : 'Cantar'}
                          </span>
                        </div>
                        <div className="text-[11px] italic text-slate-300 mt-0.5 line-clamp-2">
                          &ldquo;{song.lyrics}&rdquo;
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {song.situation === 'gol'
                            ? 'Cântico de Gol'
                            : song.situation === 'pressao'
                            ? 'Cântico de Pressão'
                            : song.audioKey
                            ? 'Áudio de Arquibancada'
                            : 'Batucada de Estádio'}{' '}
                          · {song.bpm} BPM
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 mt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                setTorcidaOpen(false);
                setAnthemsTab('torcida');
                setAnthemsOpen(true);
              }}
              className="w-full py-2 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-400/35 text-xs font-bold text-orange-200 cursor-pointer"
            >
              Ver Todas as Torcidas Organizadas do Brasil
            </button>
          </div>
        </div>
      )}

      {/* Substitutions Drawer with Live Stamina */}
      {subsOpen && !remoteContext && (
        <div className="absolute top-16 right-4 z-30 w-84 rounded-xl bg-[#09120f] border border-white/15 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
            <div>
              <div className="text-xs font-extrabold uppercase text-white">
                Substituições · {userClub.shortName} ({5 - subsUsed} restantes)
              </div>
              <div className="text-[10px] text-slate-400">
                Selecione quem sai (energia atual) e quem entra
              </div>
            </div>
            <button onClick={() => setSubsOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mb-3">
            <label className="block text-[11px] text-slate-400 mb-1">1. Quem sai de campo:</label>
            <select
              value={selectedOutSlot}
              onChange={(e) => setSelectedOutSlot(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-lg bg-[#060b09] border border-white/15 text-xs text-white"
            >
              {activeStarters.map((p, idx) => {
                const perf = (hud.playerPerformances ?? []).find(
                  (pf) =>
                    pf.team === userSide &&
                    ((p.id && pf.playerId === p.id) || (pf.number === p.number && pf.name === p.name))
                );
                const stam = Math.round(perf?.stamina ?? 100);
                return (
                  <option key={`${p.number}-${idx}`} value={idx}>
                    #{p.number} {p.name} ({p.position} · {stam}% energia{perf?.yellowCards ? ' · 🟨' : ''})
                  </option>
                );
              })}
            </select>
            {(() => {
              const outP = activeStarters[selectedOutSlot];
              const perf = outP
                ? (hud.playerPerformances ?? []).find(
                    (pf) =>
                      pf.team === userSide &&
                      ((outP.id && pf.playerId === outP.id) ||
                        (pf.number === outP.number && pf.name === outP.name))
                  )
                : undefined;
              const stam = Math.round(perf?.stamina ?? 100);
              return (
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-300">
                  <span>Fôlego:</span>
                  <div className="flex-1 h-1.5 rounded bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${
                        stam >= 70 ? 'bg-emerald-400' : stam >= 50 ? 'bg-amber-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${stam}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular font-bold">{stam}%</span>
                </div>
              );
            })()}
          </div>

          <div className="text-[11px] text-slate-400 mb-1.5">2. Escolha quem entra do banco:</div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {benchPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">Sem reservas disponíveis.</p>
            ) : (
              benchPlayers.map((sub, bIdx) => (
                <button
                  key={`${sub.number}-${sub.name}-${bIdx}`}
                  disabled={subsUsed >= 5}
                  onClick={() => handleSubstitute(bIdx)}
                  className="w-full flex items-center justify-between p-2 rounded-lg bg-white/5 hover:bg-emerald-500/20 border border-white/10 text-left cursor-pointer disabled:opacity-40"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerAvatarPhoto
                      name={sub.name}
                      clubName={userClub.name}
                      number={sub.number}
                      primaryColor={userClub.colors.primary}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        #{sub.number} {sub.name}
                      </div>
                      <div className="text-[10px] text-slate-400">{sub.position}</div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-amber-400 ml-2">
                    OVR {sub.rating}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Nintendo Switch OLED Realistic Handheld Joy-Con Rails */}
      {showFullHud &&
        equippedConsole === 'switch_oled' &&
        activeDeviceProfile === 'console' &&
        switchHandheldHud &&
        !isSimMode &&
        (hud.phase === 'playing' || hud.phase === 'kickoff') && (
          <>
            {/* Left White Joy-Con Rail */}
            <div className="pointer-events-auto absolute left-2 top-1/2 -translate-y-1/2 z-20 hidden sm:flex flex-col items-center gap-3 w-12 py-4 rounded-2xl bg-[#f1f5f9]/95 border-2 border-slate-300 shadow-2xl text-slate-900 select-none">
              <div className="w-6 h-6 rounded-full bg-slate-800 border-2 border-slate-600 shadow-inner" title="Joy-Con L Stick" />
              <div className="grid grid-cols-3 gap-0.5 text-[8px] font-black">
                <span />
                <button
                  type="button"
                  onClick={() => engineRef.current?.setHomeMentality('attacking')}
                  className="w-3 h-3 rounded-full bg-slate-800 text-white flex items-center justify-center cursor-pointer"
                  title="Ofensiva"
                >
                  ▲
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => engineRef.current?.setHomeMentality('balanced')}
                  className="w-3 h-3 rounded-full bg-slate-800 text-white flex items-center justify-center cursor-pointer"
                  title="Equilibrada"
                >
                  ◀
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => engineRef.current?.setHomeMentality('high_press')}
                  className="w-3 h-3 rounded-full bg-slate-800 text-white flex items-center justify-center cursor-pointer"
                  title="Pressão"
                >
                  ▶
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => engineRef.current?.setHomeMentality('defensive')}
                  className="w-3 h-3 rounded-full bg-slate-800 text-white flex items-center justify-center cursor-pointer"
                  title="Defensiva"
                >
                  ▼
                </button>
                <span />
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.switchActivePlayer()}
                className="px-1.5 py-0.5 rounded bg-slate-800 text-white text-[9px] font-black cursor-pointer"
              >
                L
              </button>
            </div>

            {/* Right White Joy-Con Rail */}
            <div className="pointer-events-auto absolute right-2 top-1/2 -translate-y-1/2 z-20 hidden sm:flex flex-col items-center gap-2.5 w-12 py-4 rounded-2xl bg-[#f1f5f9]/95 border-2 border-slate-300 shadow-2xl text-slate-900 select-none">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerFinesseShot()}
                className="px-1.5 py-0.5 rounded bg-slate-800 text-white text-[9px] font-black cursor-pointer"
              >
                R
              </button>
              <div className="grid grid-cols-3 gap-0.5 items-center justify-items-center">
                <span />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerThroughBall()}
                  className="w-4 h-4 rounded-full bg-slate-900 text-white text-[8px] font-black cursor-pointer"
                  title="X · Lançar"
                >
                  X
                </button>
                <span />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.startChargingShot()}
                  onPointerUp={() => engineRef.current?.releaseShotCharge()}
                  className="w-4 h-4 rounded-full bg-rose-600 text-white text-[8px] font-black cursor-pointer"
                  title="Y · Chutar"
                >
                  Y
                </button>
                <span />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerSkillMove()}
                  className="w-4 h-4 rounded-full bg-slate-900 text-white text-[8px] font-black cursor-pointer"
                  title="A · Drible"
                >
                  A
                </button>
                <span />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerPassOrSwitch()}
                  className="w-4 h-4 rounded-full bg-sky-600 text-white text-[8px] font-black cursor-pointer"
                  title="B · Passar"
                >
                  B
                </button>
                <span />
              </div>
              <div className="w-6 h-6 rounded-full bg-slate-800 border-2 border-slate-600 shadow-inner" title="Joy-Con R Stick" />
            </div>
          </>
        )}

      {/* Authentic Console Mode Broadcast HUD (PS5 / Xbox Series X / Switch OLED) */}
      {!cleanScreenMode &&
        showFullHud &&
        activeDeviceProfile === 'console' &&
        !isSimMode &&
        (hud.phase === 'playing' || hud.phase === 'kickoff' || hud.phase === 'goal') &&
        !subsOpen &&
        !torcidaOpen &&
        !anthemsOpen &&
        !controlsOpen && (
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 px-4 sm:px-8 flex flex-col lg:flex-row items-center lg:items-end justify-between gap-3">
            {/* Bottom-Left: Console Player Stamina Nameplate + Shot Power + D-Pad Mentality */}
            <div className="pointer-events-auto flex flex-col gap-1.5 w-full max-w-[280px] rounded-xl bg-[#070b10]/90 border border-white/15 px-3.5 py-2.5 shadow-2xl">
              {hud.shotPower > 0.05 && (
                <div className="space-y-1 pb-1 border-b border-white/10">
                  <div className="flex justify-between text-[10px] font-bold text-amber-300">
                    <span>FORÇA DO CHUTE</span>
                    <span className="font-mono-tabular">{Math.round(hud.shotPower * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
                      style={{ width: `${Math.round(hud.shotPower * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PlayerAvatarPhoto
                    name={hud.activePlayerName}
                    clubName={userClub.name}
                    number={hud.activePlayerNumber}
                    primaryColor={userClub.colors.primary}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      #{hud.activePlayerNumber} {hud.activePlayerName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {userClub.shortName} ·{' '}
                      <span className="text-emerald-300 font-semibold">
                        {MENTALITY_LABELS[hud.homeMentality]}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="font-mono-tabular text-[11px] font-black text-emerald-300">
                    {hud.activePlayerStamina ?? 100}%
                  </span>
                  <span className="font-mono-tabular text-[10px] font-bold text-sky-300">
                    {(hud.activePlayerSpeedKmh ?? 0).toFixed(1)} km/h
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    (hud.activePlayerStamina ?? 100) >= 65
                      ? 'bg-emerald-400'
                      : (hud.activePlayerStamina ?? 100) >= 40
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${hud.activePlayerStamina ?? 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-1 pt-0.5">
                {(
                  [
                    ['defensive', 'Def'],
                    ['balanced', 'Eq'],
                    ['attacking', 'Of'],
                    ['high_press', 'Press'],
                  ] as const
                ).map(([mId, mLbl]) => (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => engineRef.current?.setHomeMentality(mId)}
                    className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                      hud.homeMentality === mId
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {mLbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom-Center: Official Console 2D Tactical Pitch Radar (Minimapa) */}
            {hud.radarPoints && hud.radarPoints.length > 0 && (
              <div className="hidden md:flex flex-col items-center gap-1">
                <div className="relative w-52 h-28 rounded-lg bg-[#081611]/88 border border-white/20 shadow-2xl overflow-hidden">
                  <div className="absolute inset-1.5 border border-white/25 rounded-sm" />
                  <div className="absolute top-1.5 bottom-1.5 left-1/2 w-px bg-white/25" />
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border border-white/25" />
                  <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-3.5 h-12 border border-l-0 border-white/25" />
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-12 border border-r-0 border-white/25" />

                  {hud.radarPoints.map((pt, idx) => {
                    const leftPct = 50 + pt.x * 46;
                    const topPct = 50 + pt.z * 44;
                    if (pt.team === 'ball') {
                      return (
                        <div
                          key={`ball-${idx}`}
                          className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border border-slate-950 shadow"
                          style={{ left: `${leftPct}%`, top: `${topPct}%`, zIndex: 3 }}
                        />
                      );
                    }
                    const dotColor =
                      pt.team === 'home' ? config.homeClub.colors.primary : config.awayClub.colors.primary;
                    return (
                      <div
                        key={`p-${idx}`}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                          pt.active ? 'w-3 h-3 ring-2 ring-amber-300' : 'w-2 h-2'
                        } border border-white/80`}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          backgroundColor: dotColor,
                          zIndex: pt.active ? 2 : 1,
                        }}
                      />
                    );
                  })}
                </div>
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-300/80">
                  Radar Tático · {consoleProduct?.name ?? 'Console'}
                </span>
              </div>
            )}

            {/* Bottom-Right: Console Controller Hardware Strip */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="rounded-xl bg-[#070b10]/90 border border-white/15 px-3.5 py-2.5 shadow-2xl space-y-1.5 max-w-sm">
                <div className="flex items-center justify-between gap-3 text-[10px]">
                  <span className="font-extrabold text-white flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" />
                    {consoleProduct?.name ?? 'Modo Console Realista'}
                  </span>
                  <span className="text-emerald-300 font-semibold truncate max-w-[160px]">
                    {connectedGamepadName
                      ? `Controle: ${connectedGamepadName}`
                      : 'Gamepad / Teclado / Tela'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tabular">
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-sky-300 font-bold">
                    {consoleScheme.pass} Passar
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-bold">
                    {consoleScheme.shoot} Chutar
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-violet-300 font-bold">
                    {consoleScheme.through} Lançar
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300 font-bold">
                    {consoleScheme.sprint} Correr
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-bold">
                    {consoleScheme.switchPlayer} Trocar
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowConsoleTouchPad((v) => !v)}
                    className="px-2 py-1 rounded bg-white/[0.07] hover:bg-white/[0.14] text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    {showConsoleTouchPad ? 'Ocultar Botões Touch' : 'Botões Touch na Tela'}
                  </button>
                  {onOpenConsoleStore && (
                    <button
                      type="button"
                      onClick={onOpenConsoleStore}
                      className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 cursor-pointer"
                    >
                      {consoleProduct ? 'Trocar Console' : 'Comprar Console'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      {/* On-Screen Virtual Analog Stick (Analógico) & Device-Specific Action Pads */}
      {!isSimMode &&
        (activeDeviceProfile === 'mobile' ||
          activeDeviceProfile === 'tablet' ||
          (activeDeviceProfile === 'console' && showConsoleTouchPad) ||
          (activeDeviceProfile === 'desktop' && analogSettings.enabled)) &&
        (hud.phase === 'playing' || hud.phase === 'kickoff') &&
        !subsOpen &&
        !torcidaOpen &&
        !anthemsOpen &&
        !controlsOpen && (
          <div style={{ opacity: analogSettings.opacity }}>
            {/* Left Virtual Analog Stick */}
            <div className="absolute bottom-20 left-4 sm:bottom-24 sm:left-7 z-20 flex flex-col items-center gap-1.5 select-none touch-none">
              <div
                ref={stickBaseRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  stickPointerIdRef.current = e.pointerId;
                  updateAnalogFromClientPos(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (stickPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  updateAnalogFromClientPos(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (stickPointerIdRef.current !== e.pointerId) return;
                  e.currentTarget.releasePointerCapture(e.pointerId);
                  resetAnalogStick();
                }}
                onPointerCancel={resetAnalogStick}
                className={`relative ${
                  activeDeviceProfile === 'mobile'
                    ? 'w-32 h-32'
                    : activeDeviceProfile === 'tablet'
                    ? 'w-36 h-36'
                    : analogSizeClass
                } rounded-full bg-[#09130f]/85 border-2 border-emerald-400/50 shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing touch-none`}
                aria-label="Analógico virtual de movimento"
              >
                <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
                <div className="w-1.5 h-1.5 rounded-full bg-white/30 pointer-events-none" />
                <div
                  className={`${
                    activeDeviceProfile === 'mobile' || activeDeviceProfile === 'tablet'
                      ? 'w-14 h-14'
                      : knobSizeClass
                  } rounded-full bg-emerald-400 border-2 border-white shadow-[0_0_18px_rgba(16,185,129,0.55)] pointer-events-none transition-transform duration-75`}
                  style={{
                    transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
                  }}
                />
              </div>
              <span className="px-2 py-0.5 rounded bg-[#07100c]/90 border border-white/10 text-[10px] font-bold tracking-wider uppercase text-slate-300 whitespace-nowrap">
                {activeDeviceProfile === 'mobile'
                  ? 'Analógico Celular'
                  : activeDeviceProfile === 'tablet'
                  ? 'Analógico Tablet'
                  : activeDeviceProfile === 'console'
                  ? 'Controle L3'
                  : `Analógico · ${formatKeyLabel(controlBindings.up)}${formatKeyLabel(
                      controlBindings.left
                    )}${formatKeyLabel(controlBindings.down)}${formatKeyLabel(controlBindings.right)}`}
              </span>
            </div>

            {/* Right Action Pad Tailored to PC / Console / Celular / Tablet */}
            <div className="absolute bottom-20 right-4 sm:bottom-24 sm:right-7 z-20 flex flex-col items-end gap-2 select-none touch-none">
              <div className="flex flex-wrap justify-end items-center gap-1.5 max-w-[270px]">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.setShielding(true);
                  }}
                  onPointerUp={() => engineRef.current?.setShielding(false)}
                  onPointerLeave={() => engineRef.current?.setShielding(false)}
                  onPointerCancel={() => engineRef.current?.setShielding(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-950/90 active:bg-emerald-500 active:text-slate-950 active:scale-95 border border-emerald-400/50 text-[10px] font-extrabold uppercase text-emerald-200 cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                >
                  Proteger · {formatKeyLabel(controlBindings.shield ?? DEFAULT_CONTROL_BINDINGS.shield)}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.triggerBallTrap();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-950/90 active:bg-cyan-400 active:text-slate-950 active:scale-95 border border-cyan-400/50 text-[10px] font-extrabold uppercase text-cyan-200 cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                >
                  Dominar · {formatKeyLabel(controlBindings.trap ?? DEFAULT_CONTROL_BINDINGS.trap)}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.triggerBodyDuel();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-950/90 active:bg-rose-500 active:text-white active:scale-95 border border-rose-400/55 text-[10px] font-extrabold uppercase text-rose-200 cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                >
                  Corpo · {formatKeyLabel(controlBindings.bodyDuel ?? DEFAULT_CONTROL_BINDINGS.bodyDuel)}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.triggerSkillMove();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-fuchsia-700/90 active:bg-fuchsia-500 active:scale-95 border border-fuchsia-300/60 text-[10px] font-extrabold uppercase text-white cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                >
                  {activeDeviceProfile === 'console'
                    ? `${consoleScheme.skillMove} · Drible`
                    : `Drible · ${formatKeyLabel(controlBindings.skill ?? DEFAULT_CONTROL_BINDINGS.skill)}`}
                </button>
                {(activeDeviceProfile === 'mobile' ||
                  activeDeviceProfile === 'tablet' ||
                  activeDeviceProfile === 'console') && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.blur();
                        engineRef.current?.switchActivePlayer();
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800/95 active:scale-95 border border-white/30 text-[10px] font-extrabold uppercase text-slate-100 cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                    >
                      {activeDeviceProfile === 'console'
                        ? `${consoleScheme.switchPlayer} · Trocar`
                        : 'Trocar'}
                    </button>
                    {(activeDeviceProfile === 'tablet' || activeDeviceProfile === 'console') && (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.currentTarget.blur();
                          engineRef.current?.triggerFinesseShot();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-orange-500/95 active:scale-95 border border-amber-200/70 text-[10px] font-extrabold uppercase text-slate-950 cursor-pointer touch-none whitespace-nowrap shadow-lg shrink-0"
                      >
                        {activeDeviceProfile === 'console'
                          ? `${consoleScheme.finesse} · Colocado`
                          : 'Colocado'}
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 items-center">
                {/* Lançar / Desarmar */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.triggerThroughBall();
                  }}
                  className={`${
                    activeDeviceProfile === 'mobile' || activeDeviceProfile === 'tablet'
                      ? 'w-[72px] h-[72px]'
                      : 'w-16 h-16 sm:w-[70px] sm:h-[70px]'
                  } rounded-full bg-violet-600/90 active:bg-violet-500 active:scale-95 border-2 border-violet-300/70 shadow-xl flex flex-col items-center justify-center text-white cursor-pointer touch-none transition-transform`}
                >
                  <span className="text-[11px] font-extrabold tracking-wide uppercase">Lançar</span>
                  <span className="text-[9px] text-violet-200 font-mono-tabular">
                    {activeDeviceProfile === 'console'
                      ? consoleScheme.through
                      : formatKeyLabel(controlBindings.through)}
                  </span>
                </button>

                {/* Correr (Sprint) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    handleSprintHold(true);
                  }}
                  onPointerUp={() => handleSprintHold(false)}
                  onPointerLeave={() => handleSprintHold(false)}
                  onPointerCancel={() => handleSprintHold(false)}
                  className={`${
                    activeDeviceProfile === 'mobile' || activeDeviceProfile === 'tablet'
                      ? 'w-[72px] h-[72px]'
                      : 'w-16 h-16 sm:w-[70px] sm:h-[70px]'
                  } rounded-full border-2 shadow-xl flex flex-col items-center justify-center cursor-pointer touch-none transition-transform active:scale-95 ${
                    virtualSprint
                      ? 'bg-emerald-400 border-white text-slate-950'
                      : 'bg-slate-800/90 border-white/30 text-white'
                  }`}
                >
                  <span className="text-[11px] font-extrabold tracking-wide uppercase">Correr</span>
                  <span className="text-[9px] opacity-80 font-mono-tabular">
                    {activeDeviceProfile === 'console'
                      ? consoleScheme.sprint
                      : formatKeyLabel(controlBindings.sprint)}
                  </span>
                </button>

                {/* Passar / Trocar */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.triggerPassOrSwitch();
                  }}
                  className={`${
                    activeDeviceProfile === 'mobile' || activeDeviceProfile === 'tablet'
                      ? 'w-[76px] h-[76px]'
                      : 'w-16 h-16 sm:w-[74px] sm:h-[74px]'
                  } rounded-full bg-sky-500 active:bg-sky-400 active:scale-95 border-2 border-white/80 shadow-xl flex flex-col items-center justify-center text-slate-950 cursor-pointer touch-none transition-transform`}
                >
                  <span className="text-xs font-extrabold tracking-wide uppercase">Passar</span>
                  <span className="text-[9px] font-bold opacity-80 font-mono-tabular">
                    {activeDeviceProfile === 'console'
                      ? consoleScheme.pass
                      : formatKeyLabel(controlBindings.pass)}
                  </span>
                </button>

                {/* Chutar (Segure para força) / Desarme */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.blur();
                    engineRef.current?.startChargingShot();
                  }}
                  onPointerUp={(e) => {
                    e.preventDefault();
                    engineRef.current?.releaseShotCharge();
                  }}
                  onPointerCancel={() => engineRef.current?.releaseShotCharge()}
                  onPointerLeave={() => {
                    if (hud.shotPower > 0.05) engineRef.current?.releaseShotCharge();
                  }}
                  className={`${
                    activeDeviceProfile === 'mobile' || activeDeviceProfile === 'tablet'
                      ? 'w-[84px] h-[84px]'
                      : 'w-[74px] h-[74px] sm:w-20 sm:h-20'
                  } rounded-full bg-amber-400 active:bg-amber-300 active:scale-95 border-2 border-white shadow-[0_0_22px_rgba(251,191,36,0.45)] flex flex-col items-center justify-center text-slate-950 cursor-pointer touch-none transition-transform`}
                >
                  <span className="text-xs sm:text-sm font-black tracking-wide uppercase">Chutar</span>
                  <span className="text-[9px] font-bold opacity-80 font-mono-tabular">
                    {activeDeviceProfile === 'console'
                      ? consoleScheme.shoot
                      : formatKeyLabel(controlBindings.shoot)}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Shot Power Meter */}
      {!cleanScreenMode && hud.shotPower > 0.05 && (
        <div className="pointer-events-none absolute bottom-52 right-6 z-20 w-44 bg-[#09110e]/95 border border-white/15 rounded-md p-2">
          <div className="flex justify-between text-[11px] font-semibold text-slate-200 mb-1">
            <span>Força do Chute</span>
            <span className="font-mono-tabular text-amber-400">{Math.round(hud.shotPower * 100)}%</span>
          </div>
          <div className="h-2 w-full bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
              style={{ width: `${Math.round(hud.shotPower * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Real-Time In-Match Realism Alert (Muscular Strain, Pendurado, Pressão da IA, Clássico) */}
      {!cleanScreenMode &&
        showFullHud &&
        hud.inMatchAlert &&
        !hud.varReview?.active &&
        hud.phase !== 'fulltime' &&
        hud.phase !== 'paused' &&
        hud.phase !== 'halftime' && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-4">
            <div className="px-4 py-2 rounded-lg bg-[#091511]/95 border border-amber-400/50 shadow-xl flex items-center gap-2 text-xs font-bold text-amber-200 max-w-lg text-center">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{hud.inMatchAlert}</span>
            </div>
          </div>
        )}

      {/* Live VAR Check Banner */}
      {hud.varReview?.active && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex justify-center px-4">
          <div
            className={`px-6 py-3 rounded-lg border-2 shadow-2xl text-center max-w-md ${
              hud.varReview.outcome === 'anulado'
                ? 'bg-[#250b12]/95 border-rose-400'
                : hud.varReview.outcome === 'penalti'
                ? 'bg-[#1a1407]/95 border-amber-400'
                : 'bg-[#120b24]/95 border-violet-400'
            }`}
          >
            <div
              className={`text-xs font-black tracking-widest uppercase ${
                hud.varReview.outcome === 'anulado'
                  ? 'text-rose-300'
                  : hud.varReview.outcome === 'penalti'
                  ? 'text-amber-300'
                  : 'text-violet-300'
              }`}
            >
              {hud.varReview.title} ·{' '}
              {hud.varReview.outcome === 'anulado'
                ? 'IMPEDIMENTO CONFIRMADO'
                : hud.varReview.outcome === 'penalti'
                ? 'PÊNALTI CONFIRMADO'
                : 'GOL CONFIRMADO'}
            </div>
            <div className="text-xs text-slate-100 mt-0.5">{hud.varReview.detail}</div>
          </div>
        </div>
      )}

      {/* HyperMotion V Shot & Ball Trajectory Telemetry */}
      {!cleanScreenMode &&
        showFullHud &&
        hud.hyperMotionShot &&
        !hud.varReview?.active &&
        hud.phase !== 'fulltime' &&
        hud.phase !== 'paused' &&
        hud.phase !== 'halftime' && (
          <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center px-4">
            <div className="px-4 py-2 rounded-lg bg-[#070b10]/92 border border-sky-400/50 shadow-2xl flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
              <span className="font-display font-black uppercase tracking-wider text-sky-300">
                HyperMotion V
              </span>
              <span className="text-white font-bold">{hud.hyperMotionShot.playerName}</span>
              <span className="text-amber-300 font-black">
                {hud.hyperMotionShot.speedKmh} km/h
              </span>
              <span className="text-slate-300">{hud.hyperMotionShot.styleLabel}</span>
              <span className="text-emerald-300">{hud.hyperMotionShot.distanceMeters}m</span>
              {hud.hyperMotionShot.spinRpm > 0 && (
                <span className="text-violet-300">{hud.hyperMotionShot.spinRpm} RPM</span>
              )}
              {hud.hyperMotionShot.isGoal && (
                <span className="text-amber-400 font-black">GOL!</span>
              )}
            </div>
          </div>
        )}

      {/* Goal Celebration Banner */}
      {hud.phase === 'goal' && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center">
          <div className="px-10 py-4 rounded-lg bg-[#07110c]/95 border-2 border-amber-400 shadow-2xl text-center">
            <div className="font-display font-extrabold italic text-5xl tracking-wider text-amber-400">
              GOOOOOL!
            </div>
            <div className="text-sm font-semibold text-white mt-1">
              {hud.lastScorerName} ·{' '}
              {hud.lastScorerClubId === config.homeClub.id ? config.homeClub.name : config.awayClub.name}
            </div>
            {hud.lastCelebrationLabel && (
              <div className="text-[11px] font-bold tracking-wide text-emerald-300 mt-1">
                Comemoração: {hud.lastCelebrationLabel}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Celebrations Selector Modal (Passinho do Jamal & Viral Dances) */}
      {celebrationPickerOpen && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#08110e] border border-amber-400/40 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Danças Virais &amp; Comemorações Famosas 3D
                </div>
                <h3 className="font-display font-extrabold text-lg text-white">
                  Escolha sua Comemoração de Gol
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCelebrationPickerOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCelebration('auto');
                  savePreferredCelebration('auto');
                  engineRef.current?.setPreferredCelebrationStyle('auto');
                  setCelebrationPickerOpen(false);
                }}
                className={`sm:col-span-2 p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  selectedCelebration === 'auto'
                    ? 'bg-emerald-500/20 border-emerald-400 text-white'
                    : 'bg-[#0b1612] border-white/10 text-slate-200 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-extrabold text-emerald-300">
                  Aleatória do Elenco (Automático)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Alterna entre as danças virais e comemorações de acordo com cada jogador que marca o gol.
                </div>
              </button>

              {CELEBRATION_CATALOG.map((cel) => {
                const active = selectedCelebration === cel.id;
                return (
                  <button
                    key={cel.id}
                    type="button"
                    onClick={() => {
                      setSelectedCelebration(cel.id);
                      savePreferredCelebration(cel.id);
                      engineRef.current?.setPreferredCelebrationStyle(cel.id);
                      setCelebrationPickerOpen(false);
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400/20 border-amber-400 text-white'
                        : 'bg-[#0b1612] border-white/10 text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold text-amber-300 uppercase">
                        {cel.tag}
                      </span>
                      <span className="text-[10px] text-slate-400">{cel.inspiredBy}</span>
                    </div>
                    <div className="font-bold text-sm text-white mt-0.5">{cel.label}</div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-snug">{cel.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Knockout Tied Draw -> Extra Time & Interactive Penalty Shootout Modal (#508 / #515) */}
      {hud.phase === 'fulltime' &&
        Boolean(config.isKnockout) &&
        hud.homeGoals === hud.awayGoals &&
        !shootoutResult && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4">
            <div className="w-full max-w-xl rounded-2xl bg-[#0a1310] border border-amber-400/40 shadow-2xl p-6 space-y-5">
              <div className="text-center space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                  Mata-Mata · Empate no Placar ({hud.homeGoals} x {hud.awayGoals})
                </div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                  {shootoutStage === 'decision'
                    ? 'Decisão do Confronto Eliminatório'
                    : 'Disputa por Pênaltis'}
                </h2>
              </div>

              {shootoutStage === 'decision' ? (
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-slate-300 text-center">
                    {hud.extraTime
                      ? 'Mesmo após a prorrogação (120 min), o duelo terminou empatado. A vaga será definida nos pênaltis!'
                      : 'O tempo regulamentar terminou empatado em confronto eliminatório. Como deseja decidir a vaga?'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {!hud.extraTime && (
                      <button
                        type="button"
                        onClick={() => {
                          engineRef.current?.startExtraTime();
                        }}
                        className="py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                      >
                        Jogar Prorrogação (30 min)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShootoutHomeKicks([]);
                        setShootoutAwayKicks([]);
                        setShootoutTurn('home');
                        setShootoutWinnerDraft(null);
                        setShootoutStage('kicking');
                      }}
                      className={`py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap ${
                        hud.extraTime ? 'sm:col-span-2' : ''
                      }`}
                    >
                      Ir para os Pênaltis
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 bg-[#070d0b] border border-white/10 rounded-xl p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">{config.homeClub.shortName}</span>
                        <span className="font-mono-tabular font-extrabold text-2xl text-amber-400">
                          {shootoutHomeKicks.filter((k) => k === 'hit').length}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from({ length: Math.max(5, shootoutHomeKicks.length) }).map((_, i) => {
                          const st = shootoutHomeKicks[i];
                          return (
                            <span
                              key={i}
                              className={`w-4 h-4 rounded-full border ${
                                st === 'hit'
                                  ? 'bg-emerald-400 border-emerald-200'
                                  : st === 'miss'
                                  ? 'bg-rose-500 border-rose-300'
                                  : 'bg-white/10 border-white/20'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">{config.awayClub.shortName}</span>
                        <span className="font-mono-tabular font-extrabold text-2xl text-amber-400">
                          {shootoutAwayKicks.filter((k) => k === 'hit').length}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from({ length: Math.max(5, shootoutAwayKicks.length) }).map((_, i) => {
                          const st = shootoutAwayKicks[i];
                          return (
                            <span
                              key={i}
                              className={`w-4 h-4 rounded-full border ${
                                st === 'hit'
                                  ? 'bg-emerald-400 border-emerald-200'
                                  : st === 'miss'
                                  ? 'bg-rose-500 border-rose-300'
                                  : 'bg-white/10 border-white/20'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="px-3 py-2.5 rounded-lg bg-[#070d0b] border border-white/10 text-xs text-slate-200 text-center">
                    {shootoutLastNote}
                  </div>

                  {shootoutWinnerDraft ? (
                    <div className="space-y-3 text-center">
                      <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-sm font-extrabold text-emerald-300">
                        Classificado:{' '}
                        {shootoutWinnerDraft.winner === 'home'
                          ? config.homeClub.name
                          : config.awayClub.name}{' '}
                        ({shootoutWinnerDraft.homeScore} x {shootoutWinnerDraft.awayScore})
                      </div>
                      <button
                        type="button"
                        onClick={() => setShootoutResult(shootoutWinnerDraft)}
                        className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                      >
                        Confirmar Classificação e Ver Súmula
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-center text-xs font-bold text-amber-300">
                        {shootoutTurn === userSide
                          ? `Sua Cobrança — Escolha o canto para bater:`
                          : `Defesa de Pênalti — Escolha o lado para o goleiro saltar:`}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ['left', 'Canto Esquerdo'],
                            ['center', 'No Meio'],
                            ['right', 'Canto Direito'],
                          ] as const
                        ).map(([dir, lbl]) => (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => handleShootoutAction(dir)}
                            className="py-3 px-2 rounded-xl bg-white/8 hover:bg-amber-400 hover:text-slate-950 border border-white/15 text-xs font-extrabold text-white cursor-pointer transition-colors"
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      {/* Full-Time Post-Match Summary Screen (Movement Heatmap + Shot Accuracy Charts) */}
      {hud.phase === 'fulltime' &&
        (!config.isKnockout || hud.homeGoals !== hud.awayGoals || shootoutResult !== null) && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-3 sm:p-5">
            <PostMatchSummary
              homeClub={config.homeClub}
              awayClub={config.awayClub}
              homeGoals={hud.homeGoals}
              awayGoals={hud.awayGoals}
              stats={{
                ...hud.stats,
                penaltyShootout: shootoutResult ?? hud.stats.penaltyShootout,
              }}
              playerPerformances={hud.playerPerformances}
              competitionName={config.competition.name}
              stadiumName={stadiumLabel}
              broadcastBadge={tvProfile.badgeText}
              userSide={userSide}
              celebrationActionLabel={
                hud.homeGoals !== hud.awayGoals || shootoutResult !== null
                  ? config.isKnockout
                    ? 'Cerimônia da Taça 3D'
                    : 'Erguer Troféu & Confetes 3D'
                  : undefined
              }
              onCelebrationAction={() => {
                const winnerSide: 'home' | 'away' =
                  shootoutResult?.winner ?? (hud.homeGoals >= hud.awayGoals ? 'home' : 'away');
                engineRef.current?.triggerTrophyLiftCeremony(winnerSide);
                setMatchCeremonyOpen(true);
              }}
              secondaryActionLabel="Vestiário Pós-Jogo (1ª Pessoa)"
              onSecondaryAction={() => {
                setPovMode('locker_fulltime');
                setPovOpen(true);
              }}
              primaryActionLabel="Concluir e Salvar Resultado"
              onPrimaryAction={() =>
                onExit({
                  homeGoals: hud.homeGoals,
                  awayGoals: hud.awayGoals,
                  stats: {
                    ...hud.stats,
                    penaltyShootout: shootoutResult ?? hud.stats.penaltyShootout,
                  },
                  playerPerformances: hud.playerPerformances,
                })
              }
            />
          </div>
        )}

      {/* Half-Time / Pause Modal */}
      {(hud.phase === 'paused' || hud.phase === 'halftime') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-[#0c1512] border border-white/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="text-center mb-4">
              <div className="text-xs font-semibold tracking-wider text-emerald-400 uppercase mb-1">
                {config.competition.name} · {tvProfile.badgeText}
                {hud.refereeName ? ` · Árbitro: ${hud.refereeName}` : ''}
              </div>
              <h2 className="font-display font-extrabold text-3xl text-white">
                {hud.phase === 'paused' ? 'Jogo Pausado' : 'Intervalo de Jogo'}
              </h2>
            </div>

            {/* Scoreboard Summary */}
            <div className="flex items-center justify-between bg-[#070d0b] border border-white/10 rounded-lg px-5 py-4 mb-4">
              <div className="flex items-center gap-3">
                <ClubCrest club={config.homeClub} size={46} />
                <div>
                  <div className="font-display font-bold text-lg text-white">{config.homeClub.shortName}</div>
                  <div className="text-xs text-slate-400">{config.homeClub.name}</div>
                </div>
              </div>

              <div className="font-mono-tabular font-extrabold text-4xl text-amber-400 px-4">
                {hud.homeGoals} - {hud.awayGoals}
              </div>

              <div className="flex items-center gap-3 text-right">
                <div>
                  <div className="font-display font-bold text-lg text-white">{config.awayClub.shortName}</div>
                  <div className="text-xs text-slate-400">{config.awayClub.name}</div>
                </div>
                <ClubCrest club={config.awayClub} size={46} />
              </div>
            </div>

            {/* Broadcast Theme Switcher (TV Aberta vs Pay-Per-View) inside Pause/Halftime */}
            <div className="rounded-lg bg-[#070d0b] border border-white/10 p-3 mb-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5" />
                  Tema do Placar ao Vivo ({tvProfile.category})
                </span>
                <span className="text-[11px] text-slate-400">{tvProfile.name}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BROADCAST_KEYS.map((key) => {
                  const prof = BROADCAST_PROFILES[key];
                  const active = broadcastStyle === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleBroadcastChange(key)}
                      className={`px-2.5 py-1.5 rounded-md border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-transparent shadow-sm'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                      style={
                        active
                          ? { backgroundColor: prof.accentBg, color: prof.accentText }
                          : undefined
                      }
                    >
                      <span className="opacity-70 text-[9px] mr-1 uppercase">{prof.category} ·</span>
                      {prof.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary Tab Switcher */}
            {hud.playerPerformances && hud.playerPerformances.length > 0 && (
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setModalTab('team')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    modalTab === 'team' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  Estatísticas da Partida
                </button>
                <button
                  onClick={() => setModalTab('players')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    modalTab === 'players' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  Notas &amp; Atuação dos Jogadores
                </button>
              </div>
            )}

            {modalTab === 'team' ? (
              <div className="space-y-4 mb-6">
                <div className="space-y-2 text-xs">
                  {[
                    { label: 'Posse de Bola', h: `${hud.stats.homePossession}%`, a: `${hud.stats.awayPossession}%` },
                    { label: 'Finalizações', h: hud.stats.homeShots, a: hud.stats.awayShots },
                    { label: 'Chutes no Gol', h: hud.stats.homeShotsOnTarget, a: hud.stats.awayShotsOnTarget },
                    { label: 'Escanteios', h: hud.stats.homeCorners ?? 0, a: hud.stats.awayCorners ?? 0 },
                    { label: 'Passes Certos', h: hud.stats.homePasses, a: hud.stats.awayPasses },
                    { label: 'Desarmes', h: hud.stats.homeTackles ?? 0, a: hud.stats.awayTackles ?? 0 },
                    { label: 'Defesas do Goleiro', h: hud.stats.homeSaves ?? 0, a: hud.stats.awaySaves ?? 0 },
                    { label: 'Faltas Cometidas', h: hud.stats.homeFouls ?? 0, a: hud.stats.awayFouls ?? 0 },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between py-1.5 border-b border-white/8 text-slate-200"
                    >
                      <span className="font-mono-tabular font-bold w-14 text-left">{row.h}</span>
                      <span className="text-slate-400">{row.label}</span>
                      <span className="font-mono-tabular font-bold w-14 text-right">{row.a}</span>
                    </div>
                  ))}
                </div>

                {!remoteContext && (
                  <div className="rounded-lg bg-[#070d0b] border border-white/10 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        Instruções Táticas em Campo
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['clear', 'Limpo'],
                            ['rain', 'Chuva'],
                            ['hot', 'Calor'],
                          ] as const
                        ).map(([wId, wLabel]) => (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => engineRef.current?.setWeather(wId)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              (hud.weather ?? 'clear') === wId
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-white/10 text-slate-300 hover:bg-white/15'
                            }`}
                          >
                            {wLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          ['tightMarking', 'Marcação sob Pressão'],
                          ['overlapFullbacks', 'Apoio dos Laterais'],
                          ['fastCounter', 'Contra-Ataque Rápido'],
                        ] as const
                      ).map(([k, lbl]) => {
                        const active = Boolean(hud.tacticalInstructions?.[k]);
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => engineRef.current?.setUserTacticalInstruction(k, !active)}
                            className={`px-2.5 py-1.5 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {active ? '✓ ' : ''}
                            {lbl}
                          </button>
                        );
                      })}
                    </div>

                    {/* Ritmo de Jogo & Amplitude */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div className="flex items-center justify-between gap-2 bg-white/5 rounded-md px-2.5 py-1.5 border border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Ritmo</span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              ['slow', 'Cadenciado'],
                              ['balanced', 'Normal'],
                              ['fast', 'Acelerado'],
                            ] as const
                          ).map(([tId, tLabel]) => (
                            <button
                              key={tId}
                              type="button"
                              onClick={() => engineRef.current?.setUserTempoWidth('tempo', tId)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                (hud.tempo ?? 'balanced') === tId
                                  ? 'bg-emerald-400 text-slate-950'
                                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
                              }`}
                            >
                              {tLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-white/5 rounded-md px-2.5 py-1.5 border border-white/10">
                        <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Amplitude</span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              ['narrow', 'Fechado'],
                              ['balanced', 'Médio'],
                              ['wide', 'Aberto'],
                            ] as const
                          ).map(([wId, wLabel]) => (
                            <button
                              key={wId}
                              type="button"
                              onClick={() => engineRef.current?.setUserTempoWidth('width', wId)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                (hud.width ?? 'balanced') === wId
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
                              }`}
                            >
                              {wLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto mb-6 border border-white/10 rounded-lg">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#08100d] text-slate-400 sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5 text-left">Jogador</th>
                      <th className="py-2 px-1.5 text-right">G</th>
                      <th className="py-2 px-1.5 text-right">A</th>
                      <th className="py-2 px-1.5 text-right">PAS</th>
                      <th className="py-2 px-1.5 text-right">DES</th>
                      <th className="py-2 px-1.5 text-right">DEF</th>
                      <th className="py-2 px-2.5 text-right">Nota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(hud.playerPerformances ?? [])
                      .filter((p) => p.team === userSide)
                      .sort((a, b) => b.rating - a.rating)
                      .map((p) => (
                        <tr key={p.playerId} className="border-t border-white/5 text-slate-200">
                          <td className="py-1.5 px-2.5 font-semibold">
                            <div className="flex items-center gap-2">
                              <PlayerAvatarPhoto
                                name={p.name}
                                clubName={userClub.name}
                                number={p.number}
                                primaryColor={userClub.colors.primary}
                                size="sm"
                              />
                              <div>
                                #{p.number} {p.name}{' '}
                                <span className="text-slate-400 font-normal">({p.position})</span>
                                {p.yellowCards > 0 && <span className="ml-1 text-amber-400">🟨</span>}
                                {p.redCards > 0 && <span className="ml-1 text-rose-500">🟥</span>}
                              </div>
                            </div>
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono-tabular">{p.goals}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono-tabular">{p.assists}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono-tabular">{p.passesCompleted}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono-tabular">{p.tackles}</td>
                          <td className="py-1.5 px-1.5 text-right font-mono-tabular">{p.saves}</td>
                          <td className="py-1.5 px-2.5 text-right font-mono-tabular font-bold text-amber-400">
                            {p.rating.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 justify-between items-center">
              <div className="flex flex-wrap gap-2">
                {!remoteContext && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubsOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Substituições ({5 - subsUsed})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setControlsOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  Controles &amp; Áudio
                </button>
                <button
                  type="button"
                  onClick={() => setShowFullHud((v) => !v)}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sky-300 font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  {showFullHud ? 'Modo Só Placar' : 'Mostrar HUD Completo'}
                </button>
              </div>
              <div className="flex flex-wrap gap-3 justify-end">
                {hud.phase === 'paused' && (
                  <button
                    onClick={handlePauseToggle}
                    className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    Continuar Partida
                  </button>
                )}
                {hud.phase === 'halftime' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPovMode('locker_halftime');
                        setPovOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4" />
                      Vestiário 1ª Pessoa
                    </button>
                    <button
                      onClick={handleResumeSecondHalf}
                      className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                    >
                      Iniciar 2º Tempo
                    </button>
                  </>
                )}
                <button
                  onClick={() => onExit(undefined)}
                  className="px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm cursor-pointer whitespace-nowrap"
                >
                  Abandonar Partida
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (only shown when full HUD is enabled) */}
      {!cleanScreenMode && showFullHud && (
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200"
        style={{
          transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 30px))',
        }}
      >
        <button
          onClick={() => setDockOpen((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#09110e]/95 border border-b-0 border-white/15 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Ocultar Controles (H)' : 'Mostrar Controles (H)'}
        </button>

        <div className="flex flex-wrap items-center gap-3 px-4 py-2 rounded-lg bg-[#09110e]/95 border border-white/15 shadow-xl max-w-[94vw]">
          {/* Camera Angles */}
          <div className="flex items-center gap-1 pr-3 border-r border-white/10">
            <Camera className="w-3.5 h-3.5 text-slate-400 mr-1" />
            {(
              [
                ['hypermotion', 'HyperMotion'],
                ['tv', 'TV'],
                ['dynamic', 'Pro'],
                ['tactical', 'Tática'],
                ['behind', 'Gol'],
              ] as [CameraPreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => handleCamera(id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  cameraPreset === id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Lighting Presets */}
          <div className="flex items-center gap-1 pr-3 border-r border-white/10">
            {LIGHTING_PRESET_OPTIONS.map((opt) => {
              const Icon =
                opt.id === 'heavy_rain'
                  ? CloudRain
                  : opt.id === 'night'
                  ? Moon
                  : opt.id === 'sunset' || opt.id === 'orange_dusk'
                  ? Sunset
                  : Sun;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => handleLighting(opt.id)}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    lighting === opt.id ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Hyper-Real Graphics Quality Toggle */}
          <button
            type="button"
            onClick={handleToggleHyperReal}
            title="Alternar renderização Hiper-Realista (Bloom + Gramado PBR + Óptica Broadcast)"
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
              hyperRealQuality
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/45'
                : 'bg-white/10 text-slate-300 hover:bg-white/15'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            {hyperRealQuality ? 'Hiper-Real' : 'Desempenho'}
          </button>

          {/* Live Tactical Mentality */}
          {!remoteContext && (
            <button
              onClick={() => engineRef.current?.cycleHomeMentality()}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Postura (T): {MENTALITY_LABELS[hud.homeMentality]}
            </button>
          )}

          {/* Quick Click Action Triggers */}
          {!remoteContext && (
            <div className="flex items-center gap-1 pr-2 border-r border-white/10">
              <button
                onClick={() => engineRef.current?.triggerPassOrSwitch()}
                className="px-2.5 py-1 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Passar ({formatKeyLabel(controlBindings.pass)})
              </button>
              <button
                onClick={() => engineRef.current?.triggerQuickShot(0.82)}
                className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Chutar ({formatKeyLabel(controlBindings.shoot)})
              </button>
            </div>
          )}

          {/* AI Narration Toggle */}
          <button
            onClick={handleAiNarrationToggle}
            title={aiNarrationEnabled ? 'Desativar Narração por IA (Gemini)' : 'Ativar Narração por IA (Gemini)'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              aiNarrationEnabled ? 'bg-amber-400/25 text-amber-300 border border-amber-400/40' : 'bg-white/10 text-slate-300'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            IA
          </button>

          {/* Narrator Voice Toggle */}
          <button
            onClick={handleSpeechToggle}
            title={speechEnabled ? 'Desativar Voz do Narrador' : 'Ativar Voz do Narrador (pt-BR)'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              speechEnabled ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-300'
            }`}
          >
            {speechEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            Voz
          </button>

          {/* Broadcast Subtitles Toggle */}
          <button
            onClick={() => setSubtitlesEnabled((v) => !v)}
            title={subtitlesEnabled ? 'Ocultar Legendas de Eventos' : 'Exibir Legendas de Eventos'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              subtitlesEnabled ? 'bg-sky-500/25 text-sky-300' : 'bg-white/10 text-slate-300'
            }`}
          >
            <Captions className="w-3.5 h-3.5" />
            Legendas
          </button>

          {/* Audio Toggle */}
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              handleMuteToggle();
            }}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="p-1.5 rounded bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>
      )}

      {/* Dynamic Real-Time Match Commentary Ticker (Always active during 3D match play) */}
      {!cleanScreenMode &&
        hud.phase !== 'intro' &&
        hud.phase !== 'fulltime' &&
        !preGameDrawerOpen &&
        !controlsOpen &&
        !anthemsOpen && (
          <MatchCommentaryTicker
            feed={commentaryFeed}
            accentColor={tvProfile.accentBg}
            narratorSpeaking={Boolean(hud.narratorSpeaking)}
            stats={{
              homePossession: hud.stats.homePossession,
              awayPossession: hud.stats.awayPossession,
              homeShots: hud.stats.homeShots,
              awayShots: hud.stats.awayShots,
              homeFouls: hud.stats.homeFouls ?? 0,
              awayFouls: hud.stats.awayFouls ?? 0,
              homeCorners: hud.stats.homeCorners ?? 0,
              awayCorners: hud.stats.awayCorners ?? 0,
            }}
            matchDurationMinutes={Math.round(((config.halfDurationSeconds * 2) / 60) * 10) / 10}
            homeClubShort={config.homeClub.shortName}
            awayClubShort={config.awayClub.shortName}
            bottomOffsetClass={
              showFullHud ? (dockOpen ? 'bottom-24' : 'bottom-12') : 'bottom-3'
            }
          />
        )}

      {/* AI Narration Error Banner (propagated cleanly when server API fails) */}
      {showFullHud && aiNarrationEnabled && hud.aiNarrationError && !controlsOpen && (
        <div className="fixed top-20 right-4 z-20 max-w-xs rounded-lg bg-rose-950/95 border border-rose-500/50 px-3 py-2 text-xs text-rose-100 shadow-lg space-y-2">
          <div className="font-bold text-rose-300">Narração IA indisponível</div>
          <p className="text-[11px] leading-snug">{hud.aiNarrationError}</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                void audioSynth.reconnectAudio();
              }}
              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[10px] font-bold text-slate-950 cursor-pointer"
            >
              Reconectar IA
            </button>
            <button
              type="button"
              onClick={handleAiNarrationToggle}
              className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-[10px] font-bold text-white cursor-pointer"
            >
              Usar Voz Sintética Local
            </button>
          </div>
        </div>
      )}

      {/* Todos os Hinos & Torcidas Organizadas do Brasil Modal */}
      <BrazilAnthemsModal
        open={anthemsOpen}
        onClose={() => setAnthemsOpen(false)}
        defaultTab={anthemsTab}
        featuredClubs={[config.homeClub, config.awayClub]}
        onPlayAnthem={(anthem) => engineRef.current?.playAnthem(anthem, userSide)}
        onPlayTorcidaSong={(song, club) =>
          engineRef.current?.triggerTorcidaChant(
            club.id === config.awayClub.id ? 'away' : 'home',
            song,
            club
          )
        }
      />

      {/* Visão em 1ª Pessoa (Avião, Ônibus, Túnel, Vestiário Intervalo e Vestiário Pós-Jogo) */}
      <FirstPersonExperienceModal
        open={povOpen}
        initialMode={povMode}
        club={userClub}
        opponentClub={userSide === 'home' ? config.awayClub : config.homeClub}
        playerName={hud.activePlayerName}
        playerNumber={hud.activePlayerNumber}
        homeGoals={hud.homeGoals}
        awayGoals={hud.awayGoals}
        isUserHome={userSide === 'home'}
        originLabel={userClub.city}
        destinationLabel={config.homeClub.city}
        onClose={() => setPovOpen(false)}
      />

      {/* Menu de Configuração de Controles, Analógico Virtual e Narração Sintética */}
      {controlsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-[#08100d] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0b1612]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-xl text-white">
                    {t.controlsModalTitle}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {t.controlsModalSubtitle}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setControlsOpen(false)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                aria-label="Fechar configurações de controles"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left: Remapear Teclas */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Mapeamento do Teclado
                  </span>
                  <button
                    onClick={() => {
                      setControlBindings({ ...DEFAULT_CONTROL_BINDINGS });
                      setAnalogSettings({ ...DEFAULT_ANALOG_SETTINGS });
                      setListeningAction(null);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restaurar Padrão
                  </button>
                </div>

                {CONTROL_ACTION_LABELS.map((item) => {
                  const isListening = listeningAction === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${
                        isListening
                          ? 'bg-amber-500/15 border-amber-400/70'
                          : 'bg-[#0d1713] border-white/10'
                      }`}
                    >
                      <span className="text-xs font-semibold text-slate-200">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => setListeningAction(isListening ? null : item.key)}
                        className={`min-w-[110px] px-3 py-1 rounded text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${
                          isListening
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 hover:bg-emerald-500/25 text-emerald-300 border border-white/15'
                        }`}
                      >
                        {isListening
                          ? 'Pressione tecla...'
                          : formatKeyLabel(controlBindings[item.key] ?? DEFAULT_CONTROL_BINDINGS[item.key])}
                      </button>
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-400 pt-1">
                  Clique em qualquer botão acima e pressione a nova tecla desejada (ESC cancela).
                </p>
              </div>

              {/* Right: Analógico Virtual + Voz Sintética */}
              <div className="md:col-span-5 space-y-4">
                {/* Virtual Analog Config */}
                <div className="rounded-xl bg-[#0c1612] border border-white/10 p-3.5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
                    Analógico Virtual na Tela
                  </div>

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-200">
                      Exibir Analógico &amp; Botões
                    </span>
                    <input
                      type="checkbox"
                      checked={analogSettings.enabled}
                      onChange={(e) =>
                        setAnalogSettings((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-emerald-500 cursor-pointer"
                    />
                  </label>

                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">Tamanho do Analógico</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['sm', 'Compacto'],
                          ['md', 'Médio'],
                          ['lg', 'Grande'],
                        ] as const
                      ).map(([sz, lbl]) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setAnalogSettings((prev) => ({ ...prev, size: sz }))}
                          className={`py-1.5 rounded text-[11px] font-bold cursor-pointer ${
                            analogSettings.size === sz
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/8 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Transparência</span>
                      <span className="font-mono-tabular text-slate-200">
                        {Math.round(analogSettings.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1}
                      step={0.05}
                      value={analogSettings.opacity}
                      onChange={(e) =>
                        setAnalogSettings((prev) => ({ ...prev, opacity: Number(e.target.value) }))
                      }
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  {/* Live Mini Visual Preview */}
                  <div className="rounded-lg bg-[#070d0a] border border-white/10 p-3 flex items-center justify-between">
                    <div
                      className="flex items-center gap-3 transition-opacity"
                      style={{ opacity: analogSettings.enabled ? analogSettings.opacity : 0.25 }}
                    >
                      <div
                        className={`rounded-full bg-[#09130f] border-2 border-emerald-400/60 flex items-center justify-center ${
                          analogSettings.size === 'sm'
                            ? 'w-12 h-12'
                            : analogSettings.size === 'lg'
                            ? 'w-16 h-16'
                            : 'w-14 h-14'
                        }`}
                      >
                        <div
                          className={`rounded-full bg-emerald-400 border border-white ${
                            analogSettings.size === 'sm'
                              ? 'w-5 h-5'
                              : analogSettings.size === 'lg'
                              ? 'w-7 h-7'
                              : 'w-6 h-6'
                          }`}
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-7 h-7 rounded-full bg-sky-500 text-slate-950 text-[8px] font-black flex items-center justify-center">
                          {formatKeyLabel(controlBindings.pass)}
                        </div>
                        <div className="w-8 h-8 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black flex items-center justify-center">
                          {formatKeyLabel(controlBindings.shoot)}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {analogSettings.enabled ? 'Ativo na tela' : 'Oculto'}
                    </span>
                  </div>
                </div>

                {/* Independent Channel Mixer & Anti-Overlap Controls */}
                <AudioMixerPanel compact />

                {/* Synthetic Voice Narration Config */}
                <div className="rounded-xl bg-[#0c1612] border border-white/10 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Narração por Voz Sintética
                    </span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.testNarratorVoice()}
                      className="px-2.5 py-1 rounded bg-amber-400/20 hover:bg-amber-400/35 text-amber-300 text-[11px] font-bold cursor-pointer"
                    >
                      Testar Voz
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-200">Narração em Tempo Real</span>
                    <input
                      type="checkbox"
                      checked={speechEnabled}
                      onChange={handleSpeechToggle}
                      className="w-4 h-4 accent-emerald-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-semibold text-amber-300 block">
                        Narração com IA (Gemini + Voz)
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Gera comentários dinâmicos e áudio realista por lance
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={aiNarrationEnabled}
                      onChange={handleAiNarrationToggle}
                      className="w-4 h-4 accent-amber-400 cursor-pointer"
                    />
                  </label>

                  {ptVoices.length > 0 && (
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Voz do Narrador</label>
                      <select
                        value={voiceUri ?? ''}
                        onChange={(e) => setVoiceUri(e.target.value || null)}
                        className="w-full px-2.5 py-1.5 rounded bg-[#070d0a] border border-white/15 text-xs text-white"
                      >
                        <option value="">Automática (pt-BR Padrão)</option>
                        {ptVoices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Velocidade da Narração</span>
                      <span className="font-mono-tabular text-slate-200">{voiceRate.toFixed(2)}x</span>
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
                </div>
                {/* Language Mode Quick Switcher */}
                <div className="rounded-xl bg-[#0c1612] border border-emerald-400/25 p-3.5 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {t.settingsLanguageLabel}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setLanguage(opt.code);
                          setVoiceUri(null);
                          setPtVoices(audioSynth.getAvailablePtVoices());
                        }}
                        className={`py-1.5 px-2 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                          language === opt.code
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {opt.shortTag} · {opt.nativeName.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-[#0b1612] flex justify-end">
              <button
                onClick={() => setControlsOpen(false)}
                className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase cursor-pointer"
              >
                {t.settingsSaveClose}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Interactive Football Tutorial Modal */}
      <FootballTutorialModal
        open={tutorialModalOpen}
        onClose={() => {
          markTutorialSeen();
          setTutorialModalOpen(false);
        }}
        deviceProfile={activeDeviceProfile}
        onChangeDeviceProfile={handleSelectDeviceProfile}
        bindings={controlBindings}
        consoleScheme={consoleScheme}
        completedActions={completedTutorialActions}
        onResetProgress={() => {
          setCompletedTutorialActions([]);
          saveCompletedTutorialActions([]);
          engineRef.current?.resetTutorialActionTracking();
        }}
        inMatch
        onOpenLivePitchHud={() => setTutorialDockOpen(true)}
      />

      {/* 3D Trophy Lift & Award Ceremony Modal */}
      {(() => {
        const winnerSide: 'home' | 'away' | null =
          shootoutResult?.winner ??
          (hud.homeGoals > hud.awayGoals ? 'home' : hud.awayGoals > hud.homeGoals ? 'away' : null);
        if (!winnerSide) return null;
        const winnerClub = winnerSide === 'home' ? config.homeClub : config.awayClub;
        const comp = config.competition;
        const tier: TrophyTier =
          comp.category === 'internacional'
            ? comp.id.includes('world') || comp.id.includes('intercontinental') || comp.id.includes('copa_do_mundo')
              ? 'mundial'
              : 'continental'
            : comp.category === 'estadual'
            ? 'estadual'
            : 'nacional';
        const topScorer = [...(hud.playerPerformances ?? [])].sort(
          (a, b) => b.goals - a.goals || b.rating - a.rating
        )[0];
        return (
          <AwardCeremonyModal
            open={matchCeremonyOpen}
            championClub={winnerClub}
            competitionName={comp.name}
            shortCompetition={comp.shortName}
            year={new Date().getFullYear()}
            tier={tier}
            subtitle={`${config.homeClub.shortName} ${hud.homeGoals} x ${hud.awayGoals} ${config.awayClub.shortName}${
              shootoutResult ? ` (${shootoutResult.homeScore}-${shootoutResult.awayScore} Pên.)` : ''
            } · ${stadiumLabel}`}
            playerHighlightName={topScorer && topScorer.goals > 0 ? `${topScorer.name} (${topScorer.goals} gol${topScorer.goals > 1 ? 's' : ''})` : undefined}
            onClose={() => setMatchCeremonyOpen(false)}
          />
        );
      })()}
    </div>
  );
};

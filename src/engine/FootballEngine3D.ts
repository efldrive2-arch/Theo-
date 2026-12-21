import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FORMATIONS } from '../data/careerUtils';
import {
  CELEBRATION_CATALOG,
  loadPreferredCelebration,
} from '../data/customization';
import { TutorialActionType } from '../data/tutorialCurriculum';
import { resolvePlayerPhysicalHint } from '../data/licensedKitCatalog';
import {
  BRAZIL_NATIONAL_ANTHEMS,
  ClubAnthem,
  ClubTorcidaSong,
  getClubAnthem,
  getClubGoalChant,
  getClubKitColors,
  getClubPressureChant,
  getClubTorcidaChant,
  getClubTorcidaPlaylist,
  getStateAnthem,
} from '../data/clubCulture';
import {
  createOrganizadaBannerTexture,
  createOrganizadaFlagTexture,
  drawClubCrestOnCanvas,
  getClubOrganizadaName,
} from '../data/torcidaOrganizada';
import {
  BroadcastStyle,
  CameraPreset,
  ChantSituation,
  Club,
  CoachSidelineStyle,
  CommentaryLine,
  ControlBindings,
  CustomCoachProfile,
  FcCelebrationStyle,
  LightingPreset,
  MatchConfig,
  MatchHudSnapshot,
  MatchPlayerPerformance,
  MatchShotEvent,
  MatchStats,
  RefereeStrictness,
  SquadPlayer,
  TacticalInstructions,
  TacticalMentality,
  TacticalTempo,
  TacticalWidth,
  TeamTactics,
} from '../types/football';
import { AuthoritativeMatchFrame, LiveMatchInput } from '../types/multiplayer';
import { audioSynth } from './audioSynth';
import { CommentaryEventType, MatchCommentaryEngine } from './commentaryEngine';
import {
  animateArticulatedCharacter,
  buildCoachRig,
  buildPlayerRig,
  PlayerRig,
} from './playerMeshBuilder';
import {
  createContactShadowTexture,
  createFootballBumpTexture,
  createFootballTexture,
  createLedBoardTexture,
  createPitchRoughnessTexture,
  createPitchTexture,
  createSkyDomeTexture,
} from './proceduralTextures';
import {
  createSuperellipseRingGeometry,
  createSuperellipseSteppedBowlGeometry,
  createSuperellipseWallGeometry,
  resolveStadiumExponent,
  sampleSuperellipsePoint,
} from './stadiumGeometryUtils';

const PITCH_HALF_X = 40;
const PITCH_HALF_Z = 25;
const GOAL_HALF_WIDTH = 4.2;
const GOAL_HEIGHT = 2.65;
const GOAL_DEPTH = 2.3;
const BALL_RADIUS = 0.25;

// Pre-allocated math helpers (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface SimPlayer {
  id: string;
  team: 'home' | 'away';
  slotIndex: number;
  data: SquadPlayer;
  rig: PlayerRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number;
  gaitPhase: number;
  kickAnimTimer: number;
  kickAnimDuration: number;
  tackleAnimTimer: number;
  turnLean: number;
  prevFacing: number;
  diveAnimTimer: number;
  diveDir: number;
  tackleCooldown: number;
  baseAnchorX: number;
  baseAnchorZ: number;
  role: 'gk' | 'def' | 'mid' | 'att';
  stamina: number;
  offBalanceTimer: number;
  offBalanceDir: number;
  isShielding: boolean;
  trapAnimTimer: number;
  fallTimer: number;
  fallDuration: number;
  fallDir: number;
  bodyDuelCooldown: number;
  bodyDuelAnimTimer: number;
  bodyMass: number;
  clothImpactPulse: number;
}

interface ConfettiParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  life: number;
}

interface FireworkParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  gravity: number;
}

interface FireworkRocket {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetY: number;
  color: THREE.Color;
  secondary: THREE.Color;
  trailTimer: number;
}

interface PaperRainParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  life: number;
  scaleX: number;
  scaleY: number;
  swirlPhase: number;
}

const _fwColorGold = new THREE.Color('#fde047');
const _fwColorWhite = new THREE.Color('#ffffff');
const _fwColorTmp = new THREE.Color();

interface TurfParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  life: number;
  maxLife: number;
}

interface PyroParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  pass: 'KeyJ',
  through: 'KeyL',
  shoot: 'Space',
  shield: 'KeyV',
  trap: 'KeyF',
  bodyDuel: 'KeyB',
  skill: 'KeyR',
};

export class FootballEngine3D {
  private container: HTMLElement;
  private config: MatchConfig;
  private onHudUpdate: (snapshot: MatchHudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private hyperRealQuality = true;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Lighting & Atmosphere
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private floodlightMats: THREE.MeshStandardMaterial[] = [];
  private warmRoofMats: THREE.MeshStandardMaterial[] = [];
  private floodlightHaloMats: THREE.MeshBasicMaterial[] = [];
  private skyDomeMesh: THREE.Mesh | null = null;
  private skyDomeMat: THREE.MeshBasicMaterial | null = null;
  private pitchMat!: THREE.MeshStandardMaterial;
  private rainMesh: THREE.InstancedMesh | null = null;
  private rainDrops: { x: number; y: number; z: number; speed: number }[] = [];
  private currentLighting: LightingPreset = 'night';

  // Camera
  private cameraPreset: CameraPreset = 'tv';
  private currentCamPos = new THREE.Vector3(0, 26, 36);
  private currentCamLook = new THREE.Vector3(0, 0, 0);
  private cameraShake = 0;

  // Dynamic Scene Objects
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private ballPos = new THREE.Vector3(0, BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSpin = new THREE.Vector3(0, 0, 0);
  private activeRing!: THREE.Mesh;
  private aimArrow!: THREE.Mesh;
  private ledTex!: THREE.CanvasTexture;
  private jumbotronCanvas: HTMLCanvasElement | null = null;
  private jumbotronCtx: CanvasRenderingContext2D | null = null;
  private jumbotronTex: THREE.CanvasTexture | null = null;
  private lastJumbotronKey = '';
  private crowdMesh!: THREE.InstancedMesh; // Torso / Jersey
  private crowdHeadMesh!: THREE.InstancedMesh; // 3D Head (skin tones)
  private crowdLegsMesh!: THREE.InstancedMesh; // 3D Legs / Shorts
  private crowdArmLMesh!: THREE.InstancedMesh; // 3D Left Cheering Arm
  private crowdArmRMesh!: THREE.InstancedMesh; // 3D Right Cheering Arm
  private crowdCount = 0;
  private crowdBaseMatrices: THREE.Matrix4[] = [];
  private crowdTransforms: { x: number; y: number; z: number; yaw: number; scale: number; phase: number }[] = [];
  private crowdJumpBoost = 0;
  private homeNetMesh!: THREE.Mesh;
  private awayNetMesh!: THREE.Mesh;
  private netRippleHome = 0;
  private netRippleAway = 0;
  private cornerFlags: THREE.Mesh[] = [];
  private crowdFlags: { mesh: THREE.Mesh; baseY: number; phaseOffset: number; pole?: THREE.Mesh }[] = [];
  // Decisive match entrance: giant rippling bandeirões & instanced stand mosaics
  private decisiveEntranceActive = false;
  private tifoDisplayAmount = 0; // 0..1 smooth unroll/fold envelope
  private tifoBanners: {
    mesh: THREE.Mesh;
    basePositions: Float32Array;
    basePos: THREE.Vector3;
    width: number;
    height: number;
    phaseOffset: number;
  }[] = [];
  private tifoTextures: THREE.CanvasTexture[] = [];
  private mosaicMesh: THREE.InstancedMesh | null = null;
  private mosaicCards: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    tiltX: number;
    wavePhase: number;
    side: 'home' | 'away' | 'center';
  }[] = [];

  // Confetti burst pool, Turf/Dirt kick-up spray pool, Pyro smoke & Progressive Turf Scars
  private confettiMesh!: THREE.InstancedMesh;
  private confettiPool: ConfettiParticle[] = [];
  private confettiDirtyFlush = false;
  private fireworkMesh!: THREE.InstancedMesh;
  private fireworkPool: FireworkParticle[] = [];
  private fireworkCursor = 0;
  private fireworkDirtyFlush = false;
  private fireworkRockets: FireworkRocket[] = [];
  private fireworkFlashLight: THREE.PointLight | null = null;
  private fireworkRocketCooldown = 0;
  private fireworkPrimaryColor = new THREE.Color('#fbbf24');
  private fireworkSecondaryColor = new THREE.Color('#ffffff');
  private paperRainMesh!: THREE.InstancedMesh;
  private paperRainPool: PaperRainParticle[] = [];
  private paperRainCursor = 0;
  private paperRainCooldown = 0;
  private paperRainDirtyFlush = false;
  private trophyCupLiftGroup: THREE.Group | null = null;
  private trophyCeremonyRing: THREE.Mesh | null = null;
  private trophyCeremonyRingB: THREE.Mesh | null = null;
  private trophyCeremonyBeams: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseZ: number; phase: number }[] = [];
  private trophySpotLight: THREE.PointLight | null = null;
  private trophyLiftTimer = 0;
  private trophyCeremonyDuration = 8.8;
  private trophySecondVolleyFired = false;
  private trophyAnthemFired = false;
  private trophyWinnerSide: 'home' | 'away' = 'home';
  private trophyCaptainIndex = -1;
  private trophyPodiumWorldPos = new THREE.Vector3(-PITCH_HALF_X + 4.8, 0, PITCH_HALF_Z + 2.35);
  private trophyPlayerSlots: Map<number, { x: number; z: number; facing: number }> = new Map();
  private trophySpotGoldColor = new THREE.Color(0xffe082);
  private trophySpotClubColor = new THREE.Color(0xfbbf24);
  private turfSprayMesh!: THREE.InstancedMesh;
  private turfSprayPool: TurfParticle[] = [];
  private turfCursor = 0;
  private pyroSmokeMesh!: THREE.InstancedMesh;
  private pyroPool: PyroParticle[] = [];
  private pyroCursor = 0;
  private turfScarsMesh!: THREE.InstancedMesh;
  private turfScarCursor = 0;
  private showPitchIndicators = true;

  // Players, Sideline Coaches, Living Bench & Simulation
  private players: SimPlayer[] = [];
  private homeCoachRig: PlayerRig | null = null;
  private awayCoachRig: PlayerRig | null = null;
  private homeBenchRigs: PlayerRig[] = [];
  private awayBenchRigs: PlayerRig[] = [];
  private homeCoachStyle: CoachSidelineStyle = 'motivador';
  private awayCoachStyle: CoachSidelineStyle = 'estrategista';
  private coachEmotionHome: 'idle' | 'angry' | 'calm' = 'idle';
  private coachEmotionAway: 'idle' | 'angry' | 'calm' = 'idle';
  private coachEmotionTimerHome = 0;
  private coachEmotionTimerAway = 0;
  private preferredCelebrationStyle: FcCelebrationStyle | 'auto' = loadPreferredCelebration();
  private activeGoalCelebrationStyle: FcCelebrationStyle = 'passinho_jamal';
  private lastCelebrationLabel = '';
  private onTutorialAction: ((action: TutorialActionType) => void) | null = null;
  private firedTutorialActions = new Set<TutorialActionType>();
  private lastGoalTeam: 'home' | 'away' | null = null;
  private playerStatsMap: Record<string, MatchPlayerPerformance> = {};
  private activeUserIndex = 10; // striker by default
  private lastTouchTeam: 'home' | 'away' = 'home';
  private lastTouchPlayer: SimPlayer | null = null;
  private lastAssistPlayer: SimPlayer | null = null;
  private lastPassIntendedTarget: SimPlayer | null = null;
  private kickLockTimer = 0;

  // Tactics & Commentary
  private homeTactics: TeamTactics;
  private awayTactics: TeamTactics;
  private commentaryEngine: MatchCommentaryEngine;
  private commentaryFeed: CommentaryLine[] = [];
  private lastCommentaryMatchMinute = -10;
  private activeChantTitle = '';
  private activeChantSituation: ChantSituation = 'geral';
  private chantBannerTimer = 0;
  private autoChantCooldown = 14;
  private pressureLevel = 0;
  private pressureSiegeTimer = 0;
  private pressureChantCooldown = 14;
  private pressureAudioAccum = 0;
  private goalChantTimer: number | null = null;

  // Match State
  private userSide: 'home' | 'away' = 'home';
  private simulationMode = false;
  private simSpeed: 1 | 2 | 4 = 1;
  private homeBenchPool: SquadPlayer[] = [];
  private awayBenchPool: SquadPlayer[] = [];
  private subsUsedHome = 0;
  private subsUsedAway = 0;
  private executedPlannedSubIds = new Set<string>();
  private autoSubCheckAccum = 0;
  private phase: MatchHudSnapshot['phase'] = 'kickoff';
  private half: 1 | 2 = 1;
  private elapsedHalfSeconds = 0;
  private introTimer = 0;
  private introHold = false;
  private introHudAccum = 0;
  private kickoffTimer = 1.1;
  private goalCelebrateTimer = 0;
  private lastScorerName = '';
  private lastScorerClubId = '';
  private paused = false;
  private weather: 'clear' | 'rain' | 'hot' = 'clear';
  private addedTimeFirstHalf = 2;
  private addedTimeSecondHalf = 3;
  private refereeStrictness: RefereeStrictness = 'balanced';
  private refereeName = 'Anderson Daronco';
  private varReview: MatchHudSnapshot['varReview'] = null;
  private varTimer = 0;
  private varCooldown = 0;
  private extraTime = false;
  private inMatchAlert: string | null = null;
  private inMatchAlertTimer = 0;
  private fatigueInjuryTriggered = false;
  private maxUserDeficit = 0;
  private aiComebackSwitched = false;
  private skillBurstTimer = 0;
  private skillBurstPlayerId: string | null = null;

  // Match Stats
  private stats: MatchStats = {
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
    homeCorners: 0,
    awayCorners: 0,
    addedTimeFirstHalf: 2,
    addedTimeSecondHalf: 3,
    extraTimePlayed: false,
    maxUserDeficit: 0,
    attendance: 42000,
  };
  private possessionSamplesHome = 1;
  private possessionSamplesTotal = 2;
  private hudEmitAccum = 0;

  // Player Movement Heatmap & Shot Telemetry
  private readonly heatmapCols = 16;
  private readonly heatmapRows = 10;
  private homeHeatmap: number[] = new Array(160).fill(0);
  private awayHeatmap: number[] = new Array(160).fill(0);
  private playerHeatmaps: Record<string, number[]> = {};
  private heatmapSampleAccum = 0;
  private shotEvents: MatchShotEvent[] = [];
  private lastShotId: string | null = null;
  private lastShotTime = -99;
  private hyperMotionShot: MatchHudSnapshot['hyperMotionShot'] = null;
  private hyperMotionShotTimer = 0;

  // Input State (separated held vs justPressed + action buffer)
  private heldKeys = new Set<string>();
  private controlBindings: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS };
  private inputSuspended = false;
  private narratorSpeaking = false;
  private aiNarrationError: string | null = null;
  private virtualMove = { x: 0, z: 0, sprint: false };
  private shieldingActive = false;
  private chargingShot = false;
  private shotPower = 0;
  private pendingAction: { type: 'pass' | 'through' | 'shot'; power: number; timer: number } | null = null;
  private aiStepTimer = 0;
  private lockedPlayerId: string | null = null;
  private callForPassCooldown = 0;

  // Online Multiplayer Mode
  private remoteMode: { side: 'home' | 'away'; sendInput: (input: LiveMatchInput) => void } | null = null;
  private remoteTargetBall = new THREE.Vector3(0, BALL_RADIUS, 0);
  private remoteTargets: { x: number; z: number; vx: number; vz: number; facing: number }[] = [];
  private remoteClockMins = 0;
  private remoteClockSecs = 0;
  private remoteSendAccum = 0;
  private pendingRemotePass = false;
  private pendingRemoteThrough = false;
  private pendingRemoteTackle = false;
  private pendingRemoteShot = 0;

  constructor(
    container: HTMLElement,
    config: MatchConfig,
    onHudUpdate: (snapshot: MatchHudSnapshot) => void,
    remoteMode?: { side: 'home' | 'away'; sendInput: (input: LiveMatchInput) => void }
  ) {
    this.remoteMode = remoteMode ?? null;
    this.container = container;
    this.config = config;
    this.onHudUpdate = onHudUpdate;
    this.userSide = remoteMode?.side ?? config.userSide ?? 'home';
    this.simulationMode = !remoteMode && Boolean(config.simulationMode);
    this.simSpeed = config.simSpeed ?? 1;
    this.lockedPlayerId = config.lockedPlayerId ?? null;
    this.currentLighting = config.lighting;
    this.weather = config.lighting === 'heavy_rain' ? 'rain' : config.weather ?? 'clear';
    this.refereeStrictness = config.refereeStrictness ?? 'balanced';
    this.refereeName = config.refereeName ?? 'Anderson Daronco';
    const baseCap = config.customStadium?.capacity ?? config.homeClub.capacity ?? 44000;
    const weatherMult = this.weather === 'rain' ? 0.78 : 0.9;
    const koMult = config.isKnockout ? 1.0 : 0.86;
    this.stats.attendance = Math.round(baseCap * weatherMult * koMult);
    this.commentaryEngine = new MatchCommentaryEngine(
      config.broadcastStyle ?? 'premiere',
      (speaking) => {
        this.narratorSpeaking = speaking;
        if (!this.disposed) this.emitHud();
      },
      (updatedLine) => {
        if (this.disposed) return;
        const idx = this.commentaryFeed.findIndex((c) => c.id === updatedLine.id);
        if (idx !== -1) {
          const next = [...this.commentaryFeed];
          next[idx] = updatedLine;
          this.commentaryFeed = next;
          this.emitHud();
        }
      },
      (errMsg) => {
        this.aiNarrationError = errMsg;
        if (!this.disposed) this.emitHud();
      }
    );
    this.homeTactics = config.homeTactics ?? {
      formation: '4-3-3',
      mentality: 'balanced',
      passingStyle: 'mixed',
      pressing: 62,
      lineHeight: 55,
    };
    this.awayTactics = config.awayTactics ?? {
      formation: '4-4-2',
      mentality: 'balanced',
      passingStyle: 'mixed',
      pressing: 55,
      lineHeight: 50,
    };

    this.initRendererAndScene();
    this.buildStadium();
    this.buildBallAndIndicators();
    this.buildTeams();
    this.applyLightingPreset(this.currentLighting);
    this.resetPositionsForKickoff('home');
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    audioSynth.startCrowdAmbience();
    if (!this.remoteMode && config.enableCeremony !== false) {
      const mixer = audioSynth.getMixerSettings();
      this.phase = 'intro';
      this.introTimer = this.decisiveEntranceActive ? 16.0 : 14.0;
      this.tifoDisplayAmount = this.decisiveEntranceActive ? 0.12 : 0;
      this.currentCamPos.set(0, 14, 34);
      this.currentCamLook.set(0, this.decisiveEntranceActive ? 2.6 : 1, 0);
      if (mixer.anthemsEnabled && mixer.autoPlayAnthemOnIntro && mixer.anthemVolume > 0.01) {
        if (mixer.introAnthemMode === 'national') {
          this.triggerNationalAnthem();
        } else if (mixer.introAnthemMode === 'state') {
          this.triggerStateAnthem(this.config.homeClub.state);
        } else if (mixer.introAnthemMode === 'club_away') {
          this.triggerClubAnthem('away');
        } else {
          this.triggerClubAnthem('home');
        }
      } else {
        this.pushCommentary('intro', 'home');
      }
      if (this.decisiveEntranceActive) {
        this.crowdJumpBoost = Math.max(this.crowdJumpBoost, 0.95);
        this.spawnPyroSmoke('home', 16);
        this.spawnPyroSmoke('away', 16);
      }
    } else {
      this.phase = 'kickoff';
      this.kickoffTimer = 0.85;
      audioSynth.playWhistle('kickoff');
      this.pushCommentary('kickoff', 'home');
    }
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareGl();
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio Environment Map (RoomEnvironment) on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 320);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);

    // 3-Point Stadium Lighting
    this.fillLight = new THREE.HemisphereLight(0x8bb8ff, 0x163d22, 0.72);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.1);
    this.keyLight.position.set(28, 48, 26);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 135;
    this.keyLight.shadow.camera.left = -48;
    this.keyLight.shadow.camera.right = 48;
    this.keyLight.shadow.camera.top = 34;
    this.keyLight.shadow.camera.bottom = -34;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    this.rimLight.position.set(-34, 24, -30);
    this.scene.add(this.rimLight);

    // Procedural Sky Dome for realistic atmospheric horizon
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(this.currentLighting),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDomeMesh = new THREE.Mesh(new THREE.SphereGeometry(235, 32, 20), this.skyDomeMat);
    this.scene.add(this.skyDomeMesh);

    // Hyper-Realistic Broadcast Post-Processing (GPU only)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.20,
        0.32,
        0.92
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
  }

  private buildStadium() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const cs = this.config.customStadium;

    // Outer stadium ground apron (prevents floating void)
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshStandardMaterial({ color: 0x0b1610, roughness: 0.95, metalness: 0.0 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = !this.isSoftwareGl;
    this.scene.add(outerGround);

    // Pitch apron surround (Athletic track, dark stadium apron, or close turf)
    const apronColor =
      cs?.trackType === 'pista_atletica'
        ? 0x8b3a2b
        : cs?.trackType === 'tapete_escuro'
        ? 0x0b1016
        : 0x0c1914;
    const apronMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(114, 82),
      new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.9 })
    );
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.y = -0.02;
    apronMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(apronMesh);

    const bowlShape = cs?.stadiumShape ?? 'oval_redondo';
    const bowlExp = resolveStadiumExponent(bowlShape, cs?.bowlRoundness);

    if (cs?.trackType === 'pista_atletica') {
      const trackRing = new THREE.Mesh(
        createSuperellipseRingGeometry(43.2, 29.8, 52.8, 37.8, bowlExp, 72),
        new THREE.MeshStandardMaterial({ color: 0x8b3a2b, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
      );
      trackRing.position.y = -0.012;
      this.scene.add(trackRing);

      const laneRing = new THREE.Mesh(
        createSuperellipseRingGeometry(47.2, 33.4, 47.58, 33.75, bowlExp, 72),
        new THREE.MeshBasicMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide })
      );
      laneRing.position.y = -0.005;
      this.scene.add(laneRing);
    }

    // Playable Grass Pitch with procedural mowed stripes, roughness map & FIFA markings
    const pitchTex = createPitchTexture(maxAniso, cs);
    const pitchRoughTex = createPitchRoughnessTexture(maxAniso, cs);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughnessMap: pitchRoughTex,
      roughness: this.weather === 'rain' ? 0.44 : 0.84,
      metalness: 0.04,
      envMapIntensity: this.weather === 'rain' ? 1.35 : 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.pitchMat = pitchMat;
    const pitchW = (PITCH_HALF_X * 2) / (1 - (96 * 2) / 2048);
    const pitchH = (PITCH_HALF_Z * 2) / (1 - (80 * 2) / 1360);
    const pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(pitchW, pitchH), pitchMat);
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.y = 0.0;
    pitchMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(pitchMesh);

    // Build 3D Goals (Away on +X, Home on -X)
    const netColorHex = cs?.netColor || '#e2e8f0';
    this.homeNetMesh = this.buildGoal(-PITCH_HALF_X, 1, netColorHex);
    this.awayNetMesh = this.buildGoal(PITCH_HALF_X, -1, netColorHex);

    // Corner Flags (4 corners)
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const flagClothMat = new THREE.MeshStandardMaterial({
      color: cs?.accentColor || this.config.competition.accentColor,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const corners: [number, number][] = [
      [-PITCH_HALF_X, -PITCH_HALF_Z],
      [PITCH_HALF_X, -PITCH_HALF_Z],
      [PITCH_HALF_X, PITCH_HALF_Z],
      [-PITCH_HALF_X, PITCH_HALF_Z],
    ];
    corners.forEach(([cx, cz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), flagPoleMat);
      pole.position.set(cx, 0.675, cz);
      this.scene.add(pole);

      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.3), flagClothMat);
      cloth.position.set(cx + (cx > 0 ? -0.22 : 0.22), 1.18, cz);
      this.scene.add(cloth);
      this.cornerFlags.push(cloth);
    });

    // Spotlighted Golden Championship Trophy Pedestal (matching opening photo touchline display)
    const trophyGroup = new THREE.Group();
    trophyGroup.position.set(-PITCH_HALF_X + 4.8, 0, PITCH_HALF_Z + 2.35);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x3b2b10,
      roughness: 0.42,
      metalness: 0.55,
    });
    const goldCupMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0x9a6b06),
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.92,
    });
    const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.72), plinthMat);
    plinthBase.position.y = 0.11;
    const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), goldCupMat);
    plinthTop.position.y = 0.28;
    trophyGroup.add(plinthBase, plinthTop);

    const cupLiftGroup = new THREE.Group();
    const cupPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.42, 16), goldCupMat);
    cupPedestal.position.y = 0.55;
    const cupStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 0.32, 14), goldCupMat);
    cupStem.position.y = 0.9;
    const cupBowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), goldCupMat);
    cupBowl.scale.set(1, 1.18, 1);
    cupBowl.position.y = 1.18;
    const cupCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldCupMat);
    cupCrown.position.y = 1.45;
    cupLiftGroup.add(cupPedestal, cupStem, cupBowl, cupCrown);
    trophyGroup.add(cupLiftGroup);
    this.trophyCupLiftGroup = cupLiftGroup;

    const ceremonyRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ceremonyRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 32), ceremonyRingMat);
    ceremonyRing.rotation.x = -Math.PI / 2;
    ceremonyRing.position.y = 0.06;
    trophyGroup.add(ceremonyRing);
    this.trophyCeremonyRing = ceremonyRing;

    const ceremonyRingBMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ceremonyRingB = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 32), ceremonyRingBMat);
    ceremonyRingB.rotation.x = -Math.PI / 2;
    ceremonyRingB.position.y = 0.08;
    trophyGroup.add(ceremonyRingB);
    this.trophyCeremonyRingB = ceremonyRingB;

    // Sweeping Volumetric Ceremony Spot Beams behind the Championship Podium
    const beamGeo = new THREE.CylinderGeometry(0.18, 1.35, 9.2, 16, 1, true);
    const beamLeftMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamLeft = new THREE.Mesh(beamGeo, beamLeftMat);
    beamLeft.position.set(-1.6, 4.4, -1.25);
    beamLeft.rotation.z = -0.32;
    trophyGroup.add(beamLeft);

    const beamRightMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamRight = new THREE.Mesh(beamGeo, beamRightMat);
    beamRight.position.set(1.6, 4.4, -1.25);
    beamRight.rotation.z = 0.32;
    trophyGroup.add(beamRight);
    this.trophyCeremonyBeams = [
      { mesh: beamLeft, mat: beamLeftMat, baseZ: -0.32, phase: 0 },
      { mesh: beamRight, mat: beamRightMat, baseZ: 0.32, phase: Math.PI * 0.7 },
    ];

    if (!this.isSoftwareGl) {
      const trophyLight = new THREE.PointLight(0xffe082, 3.2, 11.5, 1.5);
      trophyLight.position.set(0, 2.55, 0.55);
      trophyGroup.add(trophyLight);
      this.trophySpotLight = trophyLight;
    }
    this.scene.add(trophyGroup);

    // LED Perimeter Advertising Boards (high-contrast stadium ribbon)
    this.ledTex = createLedBoardTexture(this.config.competition, maxAniso);
    const ledMat = new THREE.MeshStandardMaterial({
      map: this.ledTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.ledTex,
      emissiveIntensity: 0.76,
      roughness: 0.32,
    });
    const boardNorth = new THREE.Mesh(new THREE.BoxGeometry(82, 1.05, 0.35), ledMat);
    boardNorth.position.set(0, 0.525, -PITCH_HALF_Z - 3.2);
    const boardSouth = boardNorth.clone();
    boardSouth.position.set(0, 0.525, PITCH_HALF_Z + 3.2);
    this.scene.add(boardNorth, boardSouth);

    const boardWest = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 50), ledMat);
    boardWest.position.set(-PITCH_HALF_X - 4.2, 0.525, 0);
    const boardEast = boardWest.clone();
    boardEast.position.set(PITCH_HALF_X + 4.2, 0.525, 0);
    this.scene.add(boardWest, boardEast);

    // Tiered Stadium Bowl Stands + 360° Maracanã-Style Continuous Curved Bowl & Tensioned Roof Canopy
    const cap = cs?.capacity ?? this.config.homeClub.capacity ?? 45000;
    const tierCount = cap >= 60000 ? 4 : cap >= 32000 ? 3 : 2;
    const standOffset = cs?.trackType === 'pista_atletica' ? 4.5 : cs?.architecture === 'alcapao_raiz' ? -1.4 : 0;
    const roofStyle = cs?.roofStyle ?? 'cobertura_total';

    const concreteMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cs?.standColor ?? '#171d23'),
      roughness: 0.88,
      metalness: 0.08,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x333c46,
      roughness: 0.52,
      metalness: 0.42,
      side: THREE.DoubleSide,
    });
    const warmRoofMat = new THREE.MeshStandardMaterial({
      color: 0x4b4238,
      emissive: new THREE.Color(0xc98236),
      emissiveIntensity: 0.52,
      roughness: 0.65,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    this.warmRoofMats.push(warmRoofMat);

    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cs?.accentColor ?? this.config.homeClub.colors.primary),
      roughness: 0.5,
      metalness: 0.15,
    });

    // Seamless 360° Curved Superellipse Bowl (default: round Maracanã/Allianz Arena; customizable in StadiumEditor!)
    const rxInner = PITCH_HALF_X + 10.5 + standOffset;
    const rzInner = PITCH_HALF_Z + 9.2 + standOffset;
    const roofHeight = 5.4 + tierCount * 2.6;
    const outerStepCount = Math.max(4, tierCount * 2);
    const stepW = 2.95;
    const stepH = 1.48;
    const bowlOuterRx = rxInner + outerStepCount * stepW + 2.0;
    const bowlOuterRz = rzInner + outerStepCount * stepW + 2.0;

    // Continuous 360° stepped curved seating bowl (no boxy corner seams!)
    const steppedBowlGeo = createSuperellipseSteppedBowlGeometry({
      rxInner,
      rzInner,
      stepWidth: stepW,
      stepHeight: stepH,
      yStart: 0.4,
      steps: outerStepCount,
      exp: bowlExp,
      segments: 76,
    });
    const steppedBowl = new THREE.Mesh(steppedBowlGeo, concreteMat);
    steppedBowl.receiveShadow = !this.isSoftwareGl;
    this.scene.add(steppedBowl);

    // Continuous curved inner parapet wall & club-color LED fascia ribbon
    const innerParapet = new THREE.Mesh(
      createSuperellipseWallGeometry(rxInner, rzInner, bowlExp, 1.55, 0, 76, 'in'),
      concreteMat
    );
    this.scene.add(innerParapet);

    const curvedRibbon = new THREE.Mesh(
      createSuperellipseWallGeometry(rxInner - 0.14, rzInner - 0.14, bowlExp, 0.82, 1.45, 76, 'in'),
      trimMat
    );
    this.scene.add(curvedRibbon);

    // Upper mid-tier club-color ring ribbon
    const midTierOffset = Math.floor(outerStepCount * 0.5) * stepW;
    const midTierY = 0.4 + Math.floor(outerStepCount * 0.5) * stepH;
    const midRibbon = new THREE.Mesh(
      createSuperellipseWallGeometry(
        rxInner + midTierOffset - 0.12,
        rzInner + midTierOffset - 0.12,
        bowlExp,
        0.55,
        midTierY - 0.15,
        76,
        'in'
      ),
      trimMat
    );
    this.scene.add(midRibbon);

    // Seamless outer architectural curved stadium drum facade (blocks void light leaks)
    const outerDrum = new THREE.Mesh(
      createSuperellipseWallGeometry(bowlOuterRx, bowlOuterRz, bowlExp, roofHeight + 1.2, 0, 76, 'out'),
      concreteMat
    );
    this.scene.add(outerDrum);

    // Outer club accent crown band around the facade
    const crownBand = new THREE.Mesh(
      createSuperellipseWallGeometry(
        bowlOuterRx + 0.12,
        bowlOuterRz + 0.12,
        bowlExp,
        1.1,
        roofHeight - 1.2,
        76,
        'out'
      ),
      trimMat
    );
    this.scene.add(crownBand);

    // Floodlight Lamp Material + Continuous 360° Curved Roof Canopy Ring
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.75 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff7e6),
      emissiveIntensity: 3.8,
      roughness: 0.18,
    });
    this.floodlightMats.push(lampMat);

    if (roofStyle === 'cobertura_total') {
      const canopySegments = 72;
      const roofInRx = rxInner - 1.5;
      const roofInRz = rzInner - 1.2;
      const roofOutRx = bowlOuterRx + 2.4;
      const roofOutRz = bowlOuterRz + 2.4;

      // Tensioned curved membrane roof underside with warm amber-gold uplighting
      const canopyGeo = createSuperellipseRingGeometry(
        roofInRx,
        roofInRz,
        roofOutRx,
        roofOutRz,
        bowlExp,
        canopySegments,
        true
      );
      const canopyMesh = new THREE.Mesh(canopyGeo, warmRoofMat);
      canopyMesh.position.y = roofHeight;
      this.scene.add(canopyMesh);

      // Top exterior curved roof skin
      const canopyTop = new THREE.Mesh(
        createSuperellipseRingGeometry(
          roofInRx,
          roofInRz,
          roofOutRx,
          roofOutRz,
          bowlExp,
          canopySegments,
          false
        ),
        roofMat
      );
      canopyTop.position.y = roofHeight + 0.45;
      this.scene.add(canopyTop);

      // Radial structural steel roof trusses & glowing inner rim floodlight bays
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfff8ea,
        transparent: true,
        opacity: 0.036,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.floodlightHaloMats.push(haloMat);

      for (let i = 0; i < 48; i++) {
        const ang = (i / 48) * Math.PI * 2;
        const pIn = sampleSuperellipsePoint(ang, roofInRx, roofInRz, bowlExp);
        const pOut = sampleSuperellipsePoint(ang, roofOutRx, roofOutRz, bowlExp);

        // Continuous white inner LED floodlight ring segment
        const ledPod = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 0.46), lampMat);
        ledPod.position.set(pIn.x, roofHeight - 0.55, pIn.z);
        ledPod.lookAt(0, roofHeight - 0.55, 0);
        this.scene.add(ledPod);

        // Radial structural rib truss
        if (i % 2 === 0) {
          const ribLen = Math.hypot(pOut.x - pIn.x, pOut.z - pIn.z);
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, ribLen), roofMat);
          rib.position.set((pIn.x + pOut.x) * 0.5, roofHeight - 0.25, (pIn.z + pOut.z) * 0.5);
          rib.lookAt(0, roofHeight - 0.25, 0);
          this.scene.add(rib);
        }

        // Downward stadium floodlight haze cones at every 4th bay
        if (i % 4 === 0) {
          const beamCone = new THREE.Mesh(new THREE.ConeGeometry(7.5, 19, 10, 1, true), haloMat);
          beamCone.position.set(pIn.x * 0.94, roofHeight - 9.2, pIn.z * 0.94);
          beamCone.lookAt(pIn.x * 0.35, 0, pIn.z * 0.35);
          beamCone.rotateX(Math.PI / 2);
          this.scene.add(beamCone);
        }
      }

      // Soft nocturnal atmospheric mist plumes above the illuminated bowl rim
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0xbcd4f0,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.floodlightHaloMats.push(mistMat);
      for (let m = 0; m < 10; m++) {
        const ang = (m / 10) * Math.PI * 2 + 0.25;
        const pm = sampleSuperellipsePoint(ang, rxInner + 4, rzInner + 4, bowlExp);
        const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(34, 15), mistMat);
        mistPlane.position.set(pm.x, roofHeight + 5.5, pm.z);
        mistPlane.lookAt(0, roofHeight + 2, 0);
        this.scene.add(mistPlane);
      }
    } else if (roofStyle === 'cobertura_lateral') {
      // Curved lateral wing roofs following the exact superellipse sidelines
      [-PITCH_HALF_Z - 14 - standOffset, PITCH_HALF_Z + 14 + standOffset].forEach((rzSide) => {
        const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(86, 0.45, 16), roofMat);
        wingRoof.position.set(0, roofHeight, rzSide);
        wingRoof.rotation.x = rzSide < 0 ? 0.06 : -0.06;
        this.scene.add(wingRoof);
      });
    }

    // 2 Giant Suspended End-Zone Jumbotron Video Scoreboards (matching opening photo)
    const jCanvas = document.createElement('canvas');
    jCanvas.width = 512;
    jCanvas.height = 256;
    const jCtx = jCanvas.getContext('2d')!;
    this.jumbotronCanvas = jCanvas;
    this.jumbotronCtx = jCtx;
    const jTex = new THREE.CanvasTexture(jCanvas);
    jTex.colorSpace = THREE.SRGBColorSpace;
    jTex.anisotropy = maxAniso;
    this.jumbotronTex = jTex;
    this.updateJumbotronTexture(0, 0, 0);

    const screenMat = new THREE.MeshStandardMaterial({
      map: jTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: jTex,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const screenFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.6 });
    const jumbotronEnds: [number, number, number][] = [
      [-PITCH_HALF_X - 7.2 - standOffset * 0.4, roofHeight - 3.6, 0],
      [PITCH_HALF_X + 7.2 + standOffset * 0.4, roofHeight - 3.6, 0],
    ];
    jumbotronEnds.forEach(([jx, jy, jz]) => {
      const jbGroup = new THREE.Group();
      jbGroup.position.set(jx, jy, jz);
      jbGroup.lookAt(0, 1.5, 0);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5.6, 0.55), screenFrameMat);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 4.9), screenMat);
      face.position.z = 0.29;
      const strutL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.8, 6), pylonMat);
      strutL.position.set(-4.2, 4.2, 0);
      const strutR = strutL.clone();
      strutR.position.x = 4.2;
      jbGroup.add(frame, face, strutL, strutR);
      this.scene.add(jbGroup);
    });

    if (cs?.floodlightStyle !== 'anel_led') {
      const pylonCoords: [number, number][] = [
        [-PITCH_HALF_X - 15 - standOffset, -PITCH_HALF_Z - 13 - standOffset],
        [PITCH_HALF_X + 15 + standOffset, -PITCH_HALF_Z - 13 - standOffset],
        [-PITCH_HALF_X - 15 - standOffset, PITCH_HALF_Z + 13 + standOffset],
        [PITCH_HALF_X + 15 + standOffset, PITCH_HALF_Z + 13 + standOffset],
      ];
      pylonCoords.forEach(([px, pz]) => {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 29, 10), pylonMat);
        mast.position.set(px, 14.5, pz);
        this.scene.add(mast);

        const head = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 0.6), pylonMat);
        head.position.set(px, 28.5, pz);
        head.lookAt(0, 0, 0);
        this.scene.add(head);

        const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.2), lampMat);
        panel.position.set(0, 0, 0.32);
        head.add(panel);
      });
    }

    // Real 3D Articulated Stadium Crowd (head, jersey torso, legs/shorts & cheering arms!)
    const maxSpecs = 1150;
    const density = cs?.crowdDensity ?? 0.9;
    const torsoGeo = new THREE.CylinderGeometry(0.21, 0.18, 0.56, 7);
    const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
    this.crowdMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, maxSpecs);

    const headGeo = new THREE.SphereGeometry(0.145, 7, 6);
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
    this.crowdHeadMesh = new THREE.InstancedMesh(headGeo, headMat, maxSpecs);

    const legsGeo = new THREE.CylinderGeometry(0.165, 0.14, 0.46, 6);
    const legsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.02 });
    this.crowdLegsMesh = new THREE.InstancedMesh(legsGeo, legsMat, maxSpecs);

    const armGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.46, 5);
    const armMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.03 });
    this.crowdArmLMesh = new THREE.InstancedMesh(armGeo, armMat, maxSpecs);
    this.crowdArmRMesh = new THREE.InstancedMesh(armGeo, armMat, maxSpecs);

    this.crowdMesh.frustumCulled = false;
    this.crowdHeadMesh.frustumCulled = false;
    this.crowdLegsMesh.frustumCulled = false;
    this.crowdArmLMesh.frustumCulled = false;
    this.crowdArmRMesh.frustumCulled = false;

    const homeCol = new THREE.Color(cs?.accentColor ?? this.config.homeClub.colors.primary);
    const homeSec = new THREE.Color(this.config.homeClub.colors.secondary);
    const awayCol = new THREE.Color(this.config.awayClub.colors.primary);
    const awaySec = new THREE.Color(this.config.awayClub.colors.secondary);
    const neutralCol = new THREE.Color('#e2e8f0');
    const skinTones = [
      new THREE.Color('#f1c29b'),
      new THREE.Color('#d9a074'),
      new THREE.Color('#c08256'),
      new THREE.Color('#8d5524'),
      new THREE.Color('#5c381f'),
      new THREE.Color('#e6b48a'),
    ];
    const legPalette = [
      new THREE.Color('#1e293b'),
      new THREE.Color('#0f172a'),
      new THREE.Color('#334155'),
      new THREE.Color('#1e3a5f'),
    ];

    let idx = 0;
    // 360° Curved Superellipse Crowd Seating hugging every step of the bowl
    for (let s = 0; s < outerStepCount && idx < maxSpecs; s++) {
      const y = 0.4 + (s + 1) * stepH + 0.02;
      const rxRing = rxInner + (s + 0.5) * stepW;
      const rzRing = rzInner + (s + 0.5) * stepW;
      const specsInRing = Math.min(180, Math.floor(maxSpecs / outerStepCount));
      for (let i = 0; i < specsInRing && idx < maxSpecs; i++) {
        if (Math.random() > density) continue;
        const ang = ((i + (s % 2) * 0.5) / specsInRing) * Math.PI * 2;
        const pt = sampleSuperellipsePoint(ang, rxRing, rzRing, bowlExp);
        const px = pt.x + (Math.random() - 0.5) * 0.35;
        const pz = pt.z + (Math.random() - 0.5) * 0.35;
        const awayBias = px > rxInner * 0.42 && Math.abs(pz) < rzInner * 0.55;
        const yaw = Math.atan2(-px, -pz) + (Math.random() - 0.5) * 0.24;
        const sc = 0.88 + Math.random() * 0.26;

        this.crowdTransforms.push({ x: px, y, z: pz, yaw, scale: sc, phase: idx * 0.41 + Math.random() * 1.2 });

        _dummy.position.set(px, y + 0.56 * sc, pz);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        this.crowdMesh.setMatrixAt(idx, _dummy.matrix);
        this.crowdBaseMatrices.push(_dummy.matrix.clone());

        _dummy.position.set(px, y + 1.0 * sc, pz);
        _dummy.updateMatrix();
        this.crowdHeadMesh.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(px, y + 0.14 * sc, pz);
        _dummy.updateMatrix();
        this.crowdLegsMesh.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(px - Math.cos(yaw) * 0.26 * sc, y + 0.72 * sc, pz + Math.sin(yaw) * 0.26 * sc);
        _dummy.updateMatrix();
        this.crowdArmLMesh.setMatrixAt(idx, _dummy.matrix);
        _dummy.position.set(px + Math.cos(yaw) * 0.26 * sc, y + 0.72 * sc, pz - Math.sin(yaw) * 0.26 * sc);
        _dummy.updateMatrix();
        this.crowdArmRMesh.setMatrixAt(idx, _dummy.matrix);

        const r = Math.random();
        const jerseyCol = awayBias
          ? r < 0.62
            ? awayCol
            : r < 0.86
            ? awaySec
            : neutralCol
          : r < 0.6
          ? homeCol
          : r < 0.86
          ? homeSec
          : neutralCol;
        this.crowdMesh.setColorAt(idx, jerseyCol);
        this.crowdArmLMesh.setColorAt(idx, jerseyCol);
        this.crowdArmRMesh.setColorAt(idx, jerseyCol);
        this.crowdHeadMesh.setColorAt(idx, skinTones[idx % skinTones.length]);
        this.crowdLegsMesh.setColorAt(idx, legPalette[idx % legPalette.length]);
        idx++;
      }
    }

    this.crowdCount = idx;
    [
      this.crowdMesh,
      this.crowdHeadMesh,
      this.crowdLegsMesh,
      this.crowdArmLMesh,
      this.crowdArmRMesh,
    ].forEach((m) => {
      m.count = idx;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      this.scene.add(m);
    });

    // Waving Stadium Flags with REAL Club Crest Emblem + Torcida Organizada Name on poles
    const homeFlagTex = createOrganizadaFlagTexture(this.config.homeClub, maxAniso);
    const awayFlagTex = createOrganizadaFlagTexture(this.config.awayClub, maxAniso);
    const homeBannerTex = createOrganizadaBannerTexture(this.config.homeClub, maxAniso);
    const awayBannerTex = createOrganizadaBannerTexture(this.config.awayClub, maxAniso);
    this.tifoTextures.push(homeFlagTex, awayFlagTex, homeBannerTex, awayBannerTex);

    const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 4.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.55 });

    const addCrowdFlags = (
      xPos: number,
      zSpan: number,
      flagTex: THREE.CanvasTexture,
      rotY: number
    ) => {
      const fMat = new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      for (let f = 0; f < 6; f++) {
        const z = -zSpan + (f / 5) * zSpan * 2;
        const baseY = 5.4 + (f % 2) * 1.4;
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(xPos, baseY - 1.2, z);
        this.scene.add(pole);

        const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.35, 5, 2), fMat);
        flagMesh.position.set(xPos, baseY, z);
        flagMesh.rotation.y = rotY;
        this.scene.add(flagMesh);
        this.crowdFlags.push({ mesh: flagMesh, baseY, phaseOffset: f * 1.12, pole });
      }
    };
    addCrowdFlags(-PITCH_HALF_X - 10.8 - standOffset, 22, homeFlagTex, Math.PI / 2);
    addCrowdFlags(PITCH_HALF_X + 10.8 + standOffset, 22, awayFlagTex, -Math.PI / 2);

    // Extra side flags behind South/North stands for the championship trophy celebration backdrop
    const addSideFlags = (zPos: number, xStart: number, xEnd: number, flagTex: THREE.CanvasTexture, rotY: number) => {
      const fMat = new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      for (let f = 0; f < 4; f++) {
        const x = xStart + (f / 3) * (xEnd - xStart);
        const baseY = 5.2 + (f % 2) * 1.2;
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(x, baseY - 1.2, zPos);
        this.scene.add(pole);

        const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.3, 5, 2), fMat);
        flagMesh.position.set(x, baseY, zPos);
        flagMesh.rotation.y = rotY;
        this.scene.add(flagMesh);
        this.crowdFlags.push({ mesh: flagMesh, baseY, phaseOffset: f * 1.3 + 0.5, pole });
      }
    };
    addSideFlags(-PITCH_HALF_Z - 9.8 - standOffset, -38, -6, homeFlagTex, 0);
    addSideFlags(-PITCH_HALF_Z - 9.8 - standOffset, 6, 38, awayFlagTex, 0);
    addSideFlags(PITCH_HALF_Z + 9.8 + standOffset, -38, -6, homeFlagTex, Math.PI);

    // Long Horizontal Stadium Faixas (Balcony Banners) with Club Crest + Organizada Name
    const homeFaixaMat = new THREE.MeshStandardMaterial({
      map: homeBannerTex,
      roughness: 0.68,
      side: THREE.DoubleSide,
    });
    const awayFaixaMat = new THREE.MeshStandardMaterial({
      map: awayBannerTex,
      roughness: 0.68,
      side: THREE.DoubleSide,
    });

    const addFaixa = (x: number, y: number, z: number, rotY: number, w: number, h: number, mat: THREE.MeshStandardMaterial) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      this.scene.add(m);
    };
    addFaixa(-21, 2.55, -PITCH_HALF_Z - 6.8 - standOffset, 0, 26, 2.15, homeFaixaMat);
    addFaixa(21, 2.55, -PITCH_HALF_Z - 6.8 - standOffset, 0, 26, 2.15, awayFaixaMat);
    addFaixa(-20, 2.55, PITCH_HALF_Z + 6.8 + standOffset, Math.PI, 28, 2.15, homeFaixaMat);
    addFaixa(20, 2.55, PITCH_HALF_Z + 6.8 + standOffset, Math.PI, 26, 2.15, awayFaixaMat);
    addFaixa(-PITCH_HALF_X - 7.8 - standOffset, 2.55, 0, Math.PI / 2, 24, 2.15, homeFaixaMat);
    addFaixa(PITCH_HALF_X + 7.8 + standOffset, 2.55, 0, -Math.PI / 2, 24, 2.15, awayFaixaMat);

    // Build dynamic Bandeirões & Stand Mosaics for decisive entrances AND championship ceremonies
    this.decisiveEntranceActive = this.isDecisiveEntranceMatch() || Boolean(this.config.isKnockout);
    if (this.decisiveEntranceActive) {
      this.buildDecisiveTifosAndMosaics(standOffset, tierCount);
    }

    // Pooled Confetti Particles for Goal & Trophy Lift Celebrations
    const confGeo = new THREE.PlaneGeometry(0.28, 0.16);
    const confMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.6,
      side: THREE.DoubleSide,
    });
    const CONFETTI_POOL_SIZE = 380;
    this.confettiMesh = new THREE.InstancedMesh(confGeo, confMat, CONFETTI_POOL_SIZE);
    this.confettiMesh.frustumCulled = false;
    const confPalette = [
      homeCol,
      new THREE.Color(this.config.homeClub.colors.secondary || '#ffffff'),
      new THREE.Color('#fde047'),
      new THREE.Color('#fbbf24'),
      new THREE.Color('#f8fafc'),
    ];
    for (let i = 0; i < CONFETTI_POOL_SIZE; i++) {
      this.confettiPool.push({
        pos: new THREE.Vector3(0, -20, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        life: 0,
      });
      _dummy.position.set(0, -20, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
      this.confettiMesh.setColorAt(i, confPalette[i % confPalette.length]);
    }
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.confettiMesh);

    // Pooled 3D Fireworks Particles (glowing additive radial bursts + rocket trails in champion club colors)
    const fwGeo = new THREE.OctahedronGeometry(0.24, 0);
    const fwMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const FIREWORK_POOL_SIZE = 440;
    this.fireworkMesh = new THREE.InstancedMesh(fwGeo, fwMat, FIREWORK_POOL_SIZE);
    this.fireworkMesh.frustumCulled = false;
    for (let i = 0; i < FIREWORK_POOL_SIZE; i++) {
      this.fireworkPool.push({
        pos: new THREE.Vector3(0, -30, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.5,
        size: 1,
        drag: 0.25,
        gravity: 3.6,
      });
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.fireworkMesh.setMatrixAt(i, _dummy.matrix);
      this.fireworkMesh.setColorAt(i, _fwColorGold);
    }
    if (this.fireworkMesh.instanceColor) this.fireworkMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.fireworkMesh);

    // Dynamic sky flash light tinted with champion firework bursts above the podium stands
    this.fireworkFlashLight = new THREE.PointLight(0xffffff, 0, 62, 1.3);
    this.fireworkFlashLight.position.set(
      this.trophyPodiumWorldPos.x + 2,
      16,
      this.trophyPodiumWorldPos.z + 15
    );
    this.scene.add(this.fireworkFlashLight);

    // Pooled Continuous Shredded Paper Rain (chuva de papel picado) strictly in champion club colors
    const paperGeo = new THREE.PlaneGeometry(0.2, 0.14);
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    const PAPER_POOL_SIZE = 380;
    this.paperRainMesh = new THREE.InstancedMesh(paperGeo, paperMat, PAPER_POOL_SIZE);
    this.paperRainMesh.frustumCulled = false;
    for (let i = 0; i < PAPER_POOL_SIZE; i++) {
      this.paperRainPool.push({
        pos: new THREE.Vector3(0, -25, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotSpeed: new THREE.Vector3(),
        life: 0,
        scaleX: 0.72 + (i % 5) * 0.18,
        scaleY: 0.68 + ((i * 3) % 4) * 0.18,
        swirlPhase: i * 0.37,
      });
      _dummy.position.set(0, -25, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.paperRainMesh.setMatrixAt(i, _dummy.matrix);
      this.paperRainMesh.setColorAt(i, confPalette[i % confPalette.length]);
    }
    if (this.paperRainMesh.instanceColor) this.paperRainMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.paperRainMesh);

    // Pooled Turf & Dirt Clod Kick-Up Spray Particles (cleat traction, tackles, strikes)
    const turfGeo = new THREE.BoxGeometry(0.065, 0.048, 0.075);
    const turfMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.0 });
    this.turfSprayMesh = new THREE.InstancedMesh(turfGeo, turfMat, 160);
    this.turfSprayMesh.frustumCulled = false;
    const soilDark = new THREE.Color('#3b2818');
    const soilWarm = new THREE.Color('#523922');
    const grassClod = new THREE.Color('#2d7a31');
    for (let i = 0; i < 160; i++) {
      this.turfSprayPool.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        life: 0,
        maxLife: 0.5,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.turfSprayMesh.setMatrixAt(i, _dummy.matrix);
      this.turfSprayMesh.setColorAt(i, i % 3 === 0 ? grassClod : i % 2 === 0 ? soilDark : soilWarm);
    }
    if (this.turfSprayMesh.instanceColor) this.turfSprayMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.turfSprayMesh);

    // Instanced Stadium Rain Streaks (activated dynamically in rainy weather)
    const rainGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.35, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const rainCount = 420;
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = this.weather === 'rain';
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 96;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 66;
      this.rainDrops.push({ x: rx, y: ry, z: rz, speed: 26 + Math.random() * 10 });
      _dummy.position.set(rx, ry, rz);
      _dummy.rotation.set(0.06, 0, -0.09);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainMesh);

    // Pooled Stadium Pyrotechnic Flare Smoke behind Goal Stands
    const pyroGeo = new THREE.SphereGeometry(0.5, 7, 6);
    const pyroMat = new THREE.MeshStandardMaterial({
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const pyroCount = 90;
    this.pyroSmokeMesh = new THREE.InstancedMesh(pyroGeo, pyroMat, pyroCount);
    this.pyroSmokeMesh.frustumCulled = false;
    const smokeAmber = new THREE.Color('#fde68a');
    for (let i = 0; i < pyroCount; i++) {
      this.pyroPool.push({
        pos: new THREE.Vector3(0, -30, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 3.4,
        baseScale: 1,
      });
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.pyroSmokeMesh.setMatrixAt(i, _dummy.matrix);
      this.pyroSmokeMesh.setColorAt(i, i % 3 === 0 ? homeCol : i % 3 === 1 ? awayCol : smokeAmber);
    }
    if (this.pyroSmokeMesh.instanceColor) this.pyroSmokeMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.pyroSmokeMesh);

    // Progressive Pitch Wear / Divot & Slide-Tackle Skid Scars over 90 Minutes
    const scarGeo = new THREE.PlaneGeometry(0.82, 0.28);
    const scarMat = new THREE.MeshStandardMaterial({
      color: 0x263918,
      roughness: 0.98,
      metalness: 0.0,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const scarCount = 80;
    this.turfScarsMesh = new THREE.InstancedMesh(scarGeo, scarMat, scarCount);
    this.turfScarsMesh.frustumCulled = false;
    for (let i = 0; i < scarCount; i++) {
      _dummy.position.set(0, -10, 0);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.turfScarsMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.turfScarsMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.turfScarsMesh);
  }

  private buildGoal(xLine: number, inwardDir: number, netColorHex: string): THREE.Mesh {
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.45 });
    const postRadius = 0.08;

    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(postRadius, postRadius, GOAL_HEIGHT, 12), postMat);
    leftPost.position.set(xLine, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
    leftPost.castShadow = !this.isSoftwareGl;

    const rightPost = leftPost.clone();
    rightPost.position.z = GOAL_HALF_WIDTH;

    const crossbar = new THREE.Mesh(
      new THREE.CylinderGeometry(postRadius, postRadius, GOAL_HALF_WIDTH * 2 + postRadius * 2, 12),
      postMat
    );
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(xLine, GOAL_HEIGHT, 0);
    crossbar.castShadow = !this.isSoftwareGl;

    // Back stanchions
    const backX = xLine - inwardDir * GOAL_DEPTH;
    const backTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, GOAL_HALF_WIDTH * 2, 8),
      postMat
    );
    backTop.rotation.x = Math.PI / 2;
    backTop.position.set(backX, GOAL_HEIGHT * 0.92, 0);

    // Goal Net
    const netGeo = new THREE.BoxGeometry(GOAL_DEPTH, GOAL_HEIGHT * 0.96, GOAL_HALF_WIDTH * 2, 6, 4, 8);
    const netMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(netColorHex),
      wireframe: true,
      transparent: true,
      opacity: 0.46,
      roughness: 0.8,
    });
    const netMesh = new THREE.Mesh(netGeo, netMat);
    netMesh.position.set(xLine - inwardDir * (GOAL_DEPTH / 2), GOAL_HEIGHT * 0.48, 0);

    group.add(leftPost, rightPost, crossbar, backTop, netMesh);
    this.scene.add(group);
    return netMesh;
  }

  private isDecisiveEntranceMatch(): boolean {
    if (this.config.isKnockout) return true;
    const comp = this.config.competition;
    if (!comp) return false;
    if (comp.format === 'knockout') return true;
    if (comp.category === 'internacional') return true;
    const hay = `${comp.id} ${comp.name}`.toLowerCase();
    return (
      hay.includes('final') ||
      hay.includes('copa') ||
      hay.includes('libertadores') ||
      hay.includes('champions') ||
      hay.includes('mundial') ||
      hay.includes('supercopa')
    );
  }

  private createTifoBannerTexture(params: {
    primary: string;
    secondary: string;
    accent: string;
    title: string;
    subtitle: string;
    variant: 'sunburst' | 'stripes' | 'center_duel';
    secondaryRight?: string;
    clubLeft?: Club;
    clubRight?: Club;
  }): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = params.variant === 'center_duel' ? 1024 : 768;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = params.primary;
    ctx.fillRect(0, 0, w, h);

    if (params.variant === 'sunburst') {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      const rays = 16;
      for (let i = 0; i < rays; i++) {
        if (i % 2 !== 0) continue;
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = ((i + 1) / rays) * Math.PI * 2;
        ctx.fillStyle = params.secondary;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, w, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (params.variant === 'center_duel') {
      ctx.fillStyle = params.primary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.56, 0);
      ctx.lineTo(w * 0.44, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = params.secondaryRight ?? params.secondary;
      ctx.beginPath();
      ctx.moveTo(w * 0.56, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(w * 0.44, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(w * 0.56, 0);
      ctx.lineTo(w * 0.44, h);
      ctx.stroke();
    } else {
      const stripeCount = 8;
      const sw = w / stripeCount;
      ctx.fillStyle = params.secondary;
      for (let i = 0; i < stripeCount; i += 2) {
        ctx.fillRect(i * sw, 0, sw, h);
      }
    }

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    ctx.fillStyle = 'rgba(6, 12, 18, 0.72)';
    ctx.fillRect(0, h * 0.25, w, h * 0.52);
    ctx.fillStyle = params.accent || '#fbbf24';
    ctx.fillRect(0, h * 0.25, w, 6);
    ctx.fillRect(0, h * 0.77 - 6, w, 6);

    // Draw real club crest emblem(s) flanking the bandeirão title
    if (params.variant === 'center_duel' && params.clubLeft && params.clubRight) {
      drawClubCrestOnCanvas(ctx, params.clubLeft, 120, h * 0.51, 76);
      drawClubCrestOnCanvas(ctx, params.clubRight, w - 120, h * 0.51, 76);
    } else if (params.clubLeft) {
      drawClubCrestOnCanvas(ctx, params.clubLeft, 118, h * 0.51, 72);
      drawClubCrestOnCanvas(ctx, params.clubLeft, w - 118, h * 0.51, 72);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 24px sans-serif';
    ctx.fillText(params.subtitle.toUpperCase(), w / 2, h * 0.36);

    ctx.fillStyle = '#ffffff';
    ctx.font = params.variant === 'center_duel' ? '900 66px sans-serif' : '900 78px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 12;
    ctx.fillText(params.title.toUpperCase(), w / 2, h * 0.56);
    ctx.shadowBlur = 0;

    // Organizada bottom shout-out
    const bottomText =
      params.variant === 'center_duel' && params.clubLeft && params.clubRight
        ? `★  ${getClubOrganizadaName(params.clubLeft)}  ·  ${getClubOrganizadaName(params.clubRight)}  ★`
        : params.clubLeft
        ? `★  ${getClubOrganizadaName(params.clubLeft)}  ★`
        : '★  ★  ★';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 22px sans-serif';
    ctx.fillText(bottomText, w / 2, h * 0.87);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.tifoTextures.push(tex);
    return tex;
  }

  private buildDecisiveTifosAndMosaics(standOffset: number, tierCount: number) {
    const home = this.config.homeClub;
    const away = this.config.awayClub;
    const compLabel = this.config.competition?.shortName || 'JOGO DECISIVO';

    const addTifoBanner = (opts: {
      x: number;
      y: number;
      z: number;
      rotY: number;
      rotX: number;
      width: number;
      height: number;
      texture: THREE.CanvasTexture;
      phaseOffset: number;
    }) => {
      const geo = new THREE.PlaneGeometry(opts.width, opts.height, 18, 8);
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const basePositions = new Float32Array(posAttr.array as Float32Array);
      const mat = new THREE.MeshStandardMaterial({
        map: opts.texture,
        roughness: 0.72,
        metalness: 0.04,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(opts.x, opts.y, opts.z);
      mesh.rotation.set(opts.rotX, opts.rotY, 0, 'YXZ');
      mesh.visible = true;
      this.scene.add(mesh);
      this.tifoBanners.push({
        mesh,
        basePositions,
        basePos: new THREE.Vector3(opts.x, opts.y, opts.z),
        width: opts.width,
        height: opts.height,
        phaseOffset: opts.phaseOffset,
      });
    };

    // 1. Center North Stand Panoramic Final Bandeirão
    const centerTex = this.createTifoBannerTexture({
      primary: home.colors.primary,
      secondary: away.colors.primary,
      secondaryRight: away.colors.primary,
      accent: '#fbbf24',
      title: `${home.shortName}  ×  ${away.shortName}`,
      subtitle: `${compLabel} · NOITE DECISIVA`,
      variant: 'center_duel',
      clubLeft: home,
      clubRight: away,
    });
    addTifoBanner({
      x: 0,
      y: 7.9,
      z: -PITCH_HALF_Z - 11.4 - standOffset,
      rotY: 0,
      rotX: -0.58,
      width: 34,
      height: 8.6,
      texture: centerTex,
      phaseOffset: 0.0,
    });

    // 2. Home End Giant Sunburst Bandeirão (behind Home Goal)
    const homeTex = this.createTifoBannerTexture({
      primary: home.colors.primary,
      secondary: home.colors.secondary,
      accent: home.colors.accent || '#fbbf24',
      title: home.shortName,
      subtitle: getClubOrganizadaName(home),
      variant: 'sunburst',
      clubLeft: home,
    });
    addTifoBanner({
      x: -PITCH_HALF_X - 12.2 - standOffset,
      y: 7.6,
      z: 0,
      rotY: Math.PI / 2,
      rotX: -0.55,
      width: 24,
      height: 8.0,
      texture: homeTex,
      phaseOffset: 1.4,
    });

    // 3. Away End Giant Striped Bandeirão (behind Away Goal)
    const awayTex = this.createTifoBannerTexture({
      primary: away.colors.primary,
      secondary: away.colors.secondary,
      accent: away.colors.accent || '#fbbf24',
      title: away.shortName,
      subtitle: getClubOrganizadaName(away),
      variant: 'stripes',
      clubLeft: away,
    });
    addTifoBanner({
      x: PITCH_HALF_X + 12.2 + standOffset,
      y: 7.6,
      z: 0,
      rotY: -Math.PI / 2,
      rotX: -0.55,
      width: 22,
      height: 7.6,
      texture: awayTex,
      phaseOffset: 2.6,
    });

    // 4. Instanced Dynamic Stand Mosaic Cards across North, Home End & Away End
    const cardGeo = new THREE.PlaneGeometry(1.15, 0.92);
    const cardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const maxCards = 680;
    this.mosaicMesh = new THREE.InstancedMesh(cardGeo, cardMat, maxCards);
    this.mosaicMesh.frustumCulled = false;

    const hPrim = new THREE.Color(home.colors.primary);
    const hSec = new THREE.Color(home.colors.secondary);
    const aPrim = new THREE.Color(away.colors.primary);
    const aSec = new THREE.Color(away.colors.secondary);
    const gold = new THREE.Color('#fbbf24');
    const white = new THREE.Color('#f8fafc');
    const rows = Math.min(4, Math.max(3, tierCount + 1));
    let mIdx = 0;

    // North flank mosaics left & right of center panoramic bandeirão
    const addMosaicBand = (
      xStart: number,
      xEnd: number,
      zBase: number,
      zDir: number,
      cols: number,
      isVertical: boolean,
      side: 'home' | 'away' | 'center'
    ) => {
      for (let r = 0; r < rows; r++) {
        const y = 3.8 + r * 2.15;
        const depth = zBase + zDir * (r * 3.15);
        for (let c = 0; c < cols && mIdx < maxCards; c++) {
          const t = cols > 1 ? c / (cols - 1) : 0.5;
          const along = xStart + (xEnd - xStart) * t;
          const x = isVertical ? depth : along;
          const z = isVertical ? along : depth;
          const rotY = isVertical ? (zDir < 0 ? Math.PI / 2 : -Math.PI / 2) : zDir < 0 ? 0 : Math.PI;
          const tiltX = -0.35;

          this.mosaicCards.push({
            x,
            y,
            z,
            rotY,
            tiltX,
            wavePhase: (t * Math.PI * 3.2) + r * 0.45,
            side,
          });

          // Crisp geometric stadium mosaic pattern (gold chevron core + club stripes)
          const centerDist = Math.abs(t - 0.5) * 2;
          let col = side === 'away' ? aPrim : hPrim;
          if (Math.abs(centerDist - (r / rows) * 0.65) < 0.14) {
            col = gold;
          } else if ((c + r) % 3 === 0) {
            col = white;
          } else if (c % 2 === 0) {
            col = side === 'away' ? aSec : hSec;
          }
          this.mosaicMesh!.setColorAt(mIdx, col);

          _dummy.position.set(x, y, z);
          _dummy.rotation.set(tiltX, rotY, 0);
          _dummy.scale.set(0.1, 0.1, 1);
          _dummy.updateMatrix();
          this.mosaicMesh!.setMatrixAt(mIdx, _dummy.matrix);
          mIdx++;
        }
      }
    };

    // North Stand left & right wing mosaics
    addMosaicBand(-43, -18.5, -PITCH_HALF_Z - 7.8 - standOffset, -1, 18, false, 'home');
    addMosaicBand(18.5, 43, -PITCH_HALF_Z - 7.8 - standOffset, -1, 18, false, 'away');
    // South Stand wide mosaic (visible when camera orbits around)
    addMosaicBand(-38, 38, PITCH_HALF_Z + 7.8 + standOffset, 1, 36, false, 'center');
    // Flank Home & Away end mosaics beside the giant end bandeirões
    addMosaicBand(-26, -13, -PITCH_HALF_X - 8.6 - standOffset, -1, 10, true, 'home');
    addMosaicBand(13, 26, -PITCH_HALF_X - 8.6 - standOffset, -1, 10, true, 'home');
    addMosaicBand(-26, -12, PITCH_HALF_X + 8.6 + standOffset, 1, 10, true, 'away');
    addMosaicBand(12, 26, PITCH_HALF_X + 8.6 + standOffset, 1, 10, true, 'away');

    this.mosaicMesh.count = mIdx;
    this.mosaicMesh.instanceMatrix.needsUpdate = true;
    if (this.mosaicMesh.instanceColor) this.mosaicMesh.instanceColor.needsUpdate = true;
    this.mosaicMesh.computeBoundingSphere();
    this.scene.add(this.mosaicMesh);
  }

  private buildBallAndIndicators() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const ballTex = createFootballTexture(maxAniso);
    const ballBumpTex = createFootballBumpTexture(maxAniso);
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 28, 24),
      new THREE.MeshPhysicalMaterial({
        map: ballTex,
        bumpMap: ballBumpTex,
        bumpScale: 0.012,
        roughness: 0.28,
        metalness: 0.06,
        clearcoat: 0.58,
        clearcoatRoughness: 0.2,
      })
    );
    this.ballMesh.castShadow = !this.isSoftwareGl;
    this.scene.add(this.ballMesh);

    const shadowTex = createContactShadowTexture();
    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.02;
    this.scene.add(this.ballShadow);

    // Active User Player Ring
    const ringGeo = new THREE.RingGeometry(0.62, 0.78, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.activeRing = new THREE.Mesh(ringGeo, ringMat);
    this.activeRing.rotation.x = -Math.PI / 2;
    this.activeRing.position.y = 0.035;
    this.scene.add(this.activeRing);

    // Subtle Aim Direction Chevron
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.35);
    arrowShape.lineTo(-0.22, -0.15);
    arrowShape.lineTo(0.22, -0.15);
    arrowShape.closePath();
    this.aimArrow = new THREE.Mesh(
      new THREE.ShapeGeometry(arrowShape),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.aimArrow.rotation.x = -Math.PI / 2;
    this.aimArrow.position.y = 0.04;
    this.scene.add(this.aimArrow);
  }

  private buildTeams() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();

    const buildFallbackBench = (club: Club): SquadPlayer[] => [
      {
        id: `res-${club.id}-12`,
        number: 18,
        name: 'Gabriel Silva',
        position: 'ATA',
        rating: Math.max(70, club.rating.att - 3),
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
        id: `res-${club.id}-13`,
        number: 20,
        name: 'Lucas Mendes',
        position: 'MEI',
        rating: Math.max(71, club.rating.mid - 2),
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
        id: `res-${club.id}-14`,
        number: 15,
        name: 'Bruno Rocha',
        position: 'VOL',
        rating: Math.max(70, club.rating.def - 2),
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

    const spawnTeam = (club: Club, squadOverride: SquadPlayer[] | undefined, tactics: TeamTactics, team: 'home' | 'away') => {
      const squad = squadOverride ?? club.squad;
      const slots = FORMATIONS[tactics.formation];
      const dir = team === 'home' ? 1 : -1;
      const kitChoice = team === 'home' ? (this.config.homeKit ?? 'home') : (this.config.awayKit ?? 'away');
      const kitColors = getClubKitColors(club, kitChoice);

      slots.forEach((slot, i) => {
        const playerData = squad[i % squad.length];
        const rig = buildPlayerRig(playerData, kitColors, shadowTex, maxAniso, !this.isSoftwareGl, { club, kitChoice });
        this.scene.add(rig.root);

        const anchorX = slot.x * (PITCH_HALF_X - 2) * dir;
        const anchorZ = slot.z * (PITCH_HALF_Z - 2) * dir;
        const pid = playerData.id ?? `${club.id}-p-${i}`;

        this.playerStatsMap[pid] = {
          playerId: pid,
          name: playerData.name,
          number: playerData.number,
          team,
          position: playerData.position,
          goals: 0,
          assists: 0,
          saves: 0,
          tackles: 0,
          passesCompleted: 0,
          passesAttempted: 0,
          shots: 0,
          yellowCards: 0,
          redCards: 0,
          rating: 6.5,
          stamina: 100,
          isDebutant: Boolean(playerData.isYouthGraduate && (playerData.careerStats?.matches ?? 0) === 0),
        };

        const bodyMass = this.computePlayerBodyMass(playerData, slot.role);

        this.players.push({
          id: pid,
          team,
          slotIndex: i,
          data: playerData,
          rig,
          pos: new THREE.Vector3(anchorX, 0, anchorZ),
          vel: new THREE.Vector3(),
          facing: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
          gaitPhase: Math.random() * Math.PI * 2,
          kickAnimTimer: 0,
          kickAnimDuration: 0.36,
          tackleAnimTimer: 0,
          turnLean: 0,
          prevFacing: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
          diveAnimTimer: 0,
          diveDir: 1,
          tackleCooldown: 0,
          baseAnchorX: anchorX,
          baseAnchorZ: anchorZ,
          role: slot.role,
          stamina: 100,
          offBalanceTimer: 0,
          offBalanceDir: 1,
          isShielding: false,
          trapAnimTimer: 0,
          fallTimer: 0,
          fallDuration: 1.0,
          fallDir: 1,
          bodyDuelCooldown: 0,
          bodyDuelAnimTimer: 0,
          bodyMass,
          clothImpactPulse: 0,
        });
      });

      const reserves = squad.slice(11);
      const pool = reserves.length > 0 ? [...reserves] : buildFallbackBench(club);
      if (team === 'home') this.homeBenchPool = pool;
      else this.awayBenchPool = pool;
    };

    spawnTeam(this.config.homeClub, this.config.customHomeSquad, this.homeTactics, 'home');
    spawnTeam(this.config.awayClub, this.config.customAwaySquad, this.awayTactics, 'away');

    // Build 3D Articulated Touchline Coaches & Dugouts on South Sideline
    const buildDugoutAndCoach = (team: 'home' | 'away', club: Club) => {
      const sideX = team === 'home' ? -9.5 : 9.5;
      const coachZ = PITCH_HALF_Z + 1.9;
      const dugoutZ = PITCH_HALF_Z + 3.05;

      // Translucent Glass Technical Bench Shelter
      const benchGroup = new THREE.Group();
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(club.colors.primary),
        transparent: true,
        opacity: 0.38,
        roughness: 0.18,
      });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.14, 1.45), frameMat);
      roof.position.set(0, 2.15, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.0, 0.08), glassMat);
      back.position.set(0, 1.05, 0.65);
      const seats = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 0.45, 0.55),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(club.colors.primary), roughness: 0.6 })
      );
      seats.position.set(0, 0.45, 0.25);
      benchGroup.add(roof, back, seats);
      benchGroup.position.set(sideX, 0, dugoutZ);
      this.scene.add(benchGroup);

      const isUserCoach = team === this.userSide;
      const customCoach = isUserCoach ? this.config.coachProfile : null;
      const coachProfile: CustomCoachProfile = customCoach ?? {
        name: `Técnico ${club.shortName}`,
        nationalityState: club.state || 'SP',
        outfit: team === 'home' ? 'terno_executivo' : 'agasalho_clube',
        suitColor: team === 'home' ? '#0f172a' : '#1e293b',
        accentColor: club.colors.primary,
        skinTone: team === 'home' ? '#c68b59' : '#d9a47e',
        hairStyle: team === 'home' ? 'fade' : 'short',
        hairColor: '#1e1b18',
        beardStyle: 'stubble',
        glasses: team === 'away',
        cap: false,
        heightCm: 179,
        buildType: 'atletico',
        sidelineStyle: team === 'home' ? 'motivador' : 'estrategista',
        preferredFormation: '4-3-3',
      };

      const rig = buildCoachRig(coachProfile, club.colors, shadowTex, !this.isSoftwareGl);
      rig.root.position.set(sideX, 0, coachZ);
      rig.root.rotation.y = Math.PI; // Facing onto the pitch (-Z)
      this.scene.add(rig.root);

      if (team === 'home') {
        this.homeCoachRig = rig;
        this.homeCoachStyle = coachProfile.sidelineStyle;
      } else {
        this.awayCoachRig = rig;
        this.awayCoachStyle = coachProfile.sidelineStyle;
      }

      // Living Bench Substitute Players beside/inside the Technical Shelter
      const benchPool = team === 'home' ? this.homeBenchPool : this.awayBenchPool;
      const kitChoice = team === 'home' ? (this.config.homeKit ?? 'home') : (this.config.awayKit ?? 'away');
      const kitColors = getClubKitColors(club, kitChoice);
      for (let b = 0; b < Math.min(3, benchPool.length); b++) {
        const subPlayer = benchPool[b];
        const subRig = buildPlayerRig(subPlayer, kitColors, shadowTex, maxAniso, !this.isSoftwareGl, { club, kitChoice });
        subRig.root.position.set(sideX - 1.55 + b * 1.55, 0, dugoutZ - 0.1);
        subRig.root.rotation.y = Math.PI;
        this.scene.add(subRig.root);
        if (team === 'home') this.homeBenchRigs.push(subRig);
        else this.awayBenchRigs.push(subRig);
      }
    };

    buildDugoutAndCoach('home', this.config.homeClub);
    buildDugoutAndCoach('away', this.config.awayClub);

    // Focus user on locked player / custom player if present on userSide, otherwise main striker (#9 / slot 10)
    const lockIdx = this.getLockedUserIndex();
    const customIdx = this.players.findIndex((p) => p.team === this.userSide && p.data.isCustomPlayer);
    const strikerIdx = this.players.findIndex((p) => p.team === this.userSide && p.slotIndex === 10);
    this.activeUserIndex = lockIdx !== -1 ? lockIdx : customIdx !== -1 ? customIdx : strikerIdx !== -1 ? strikerIdx : 10;
  }

  private getLockedUserIndex(): number {
    if (!this.lockedPlayerId) return -1;
    const byExact = this.players.findIndex(
      (p) =>
        p.team === this.userSide &&
        (p.id === this.lockedPlayerId || p.data.id === this.lockedPlayerId)
    );
    if (byExact !== -1) return byExact;
    return this.players.findIndex((p) => p.team === this.userSide && p.data.isCustomPlayer);
  }

  private computePlayerBodyMass(playerData: SquadPlayer, role?: SimPlayer['role']): number {
    const physHint = resolvePlayerPhysicalHint(playerData);
    const hScale = playerData.heightScale ?? physHint.heightScale;
    const weightKg = playerData.weightKg ?? physHint.weightKg;
    const bType = playerData.bodyType ?? physHint.bodyType;
    const tone = playerData.muscleTone ?? physHint.muscleTone;
    const wNorm = (weightKg - 75) / 28;
    const hNorm = (hScale - 1.0) * 1.1;
    const bodyBonus =
      bType === 'robusto'
        ? 0.16
        : bType === 'forte'
        ? 0.14
        : bType === 'musculoso'
        ? 0.11
        : bType === 'esguio'
        ? -0.09
        : 0.01;
    const roleBonus = role === 'def' ? 0.04 : role === 'gk' ? 0.06 : 0;
    return THREE.MathUtils.clamp(
      0.80 +
        ((playerData.physical ?? 74) / 100) * 0.28 +
        (tone / 100) * 0.08 +
        wNorm * 0.22 +
        hNorm * 0.10 +
        bodyBonus +
        roleBonus,
      0.64,
      1.56
    );
  }

  public applyLightingPreset(preset: LightingPreset) {
    this.currentLighting = preset;
    if (this.skyDomeMat) {
      const oldTex = this.skyDomeMat.map;
      this.skyDomeMat.map = createSkyDomeTexture(preset);
      this.skyDomeMat.needsUpdate = true;
      oldTex?.dispose();
    }
    if (preset === 'night') {
      const sky = new THREE.Color(0x02050c);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x030812, 0.0028);
      this.renderer.toneMappingExposure = 1.16;
      this.keyLight.color.setHex(0xfff7ec);
      this.keyLight.intensity = 2.65;
      this.keyLight.position.set(28, 48, 26);
      this.fillLight.color.setHex(0x8bb8ff);
      this.fillLight.groundColor.setHex(0x13331e);
      this.fillLight.intensity = 0.64;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 1.15;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 4.0));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.56));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0.045));
    } else if (preset === 'sunset') {
      const sky = new THREE.Color(0x2d1b2e);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x2d1b2e, 0.0040);
      this.renderer.toneMappingExposure = 1.13;
      this.keyLight.color.setHex(0xffb870);
      this.keyLight.intensity = 2.52;
      this.keyLight.position.set(-48, 24, 30);
      this.fillLight.color.setHex(0xfda4af);
      this.fillLight.groundColor.setHex(0x1f3622);
      this.fillLight.intensity = 0.84;
      this.rimLight.color.setHex(0xfdba74);
      this.rimLight.intensity = 1.02;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 2.2));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.34));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0.024));
    } else if (preset === 'orange_dusk') {
      const sky = new THREE.Color(0x3a180d);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x4a2010, 0.0048);
      this.renderer.toneMappingExposure = 1.15;
      this.keyLight.color.setHex(0xff8c3a);
      this.keyLight.intensity = 2.68;
      this.keyLight.position.set(-54, 17, 26);
      this.fillLight.color.setHex(0xfb923c);
      this.fillLight.groundColor.setHex(0x241f14);
      this.fillLight.intensity = 0.88;
      this.rimLight.color.setHex(0xfed7aa);
      this.rimLight.intensity = 1.12;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 2.6));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.42));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0.032));
    } else if (preset === 'dawn_mist') {
      const sky = new THREE.Color(0x647d94);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x9fb4c7, 0.0086);
      this.renderer.toneMappingExposure = 1.08;
      this.keyLight.color.setHex(0xffe8bd);
      this.keyLight.intensity = 2.1;
      this.keyLight.position.set(52, 19, -24);
      this.fillLight.color.setHex(0xcbd5e1);
      this.fillLight.groundColor.setHex(0x1f3d2b);
      this.fillLight.intensity = 0.94;
      this.rimLight.color.setHex(0xe2e8f0);
      this.rimLight.intensity = 0.88;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 1.45));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.22));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0.022));
    } else if (preset === 'heavy_rain') {
      const sky = new THREE.Color(0x182232);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x1c2838, 0.0082);
      this.renderer.toneMappingExposure = 1.1;
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.95;
      this.keyLight.position.set(22, 46, 20);
      this.fillLight.color.setHex(0x64748b);
      this.fillLight.groundColor.setHex(0x112b1b);
      this.fillLight.intensity = 0.78;
      this.rimLight.color.setHex(0x94a3b8);
      this.rimLight.intensity = 1.18;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 4.4));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.48));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0.068));
    } else {
      const sky = new THREE.Color(0x7cc4f5);
      this.scene.background = sky;
      this.scene.fog = new THREE.FogExp2(0x8fd0f7, 0.0022);
      this.renderer.toneMappingExposure = 1.05;
      this.keyLight.color.setHex(0xfffbe8);
      this.keyLight.intensity = 2.6;
      this.keyLight.position.set(32, 56, 22);
      this.fillLight.color.setHex(0xbbe4ff);
      this.fillLight.groundColor.setHex(0x23522d);
      this.fillLight.intensity = 0.96;
      this.rimLight.color.setHex(0xe0f2fe);
      this.rimLight.intensity = 0.72;
      this.floodlightMats.forEach((m) => (m.emissiveIntensity = 0.15));
      this.warmRoofMats.forEach((m) => (m.emissiveIntensity = 0.04));
      this.floodlightHaloMats.forEach((m) => (m.opacity = 0));
    }
    if (preset === 'heavy_rain') {
      this.weather = 'rain';
      this.syncWeatherOptics();
    } else {
      const fallbackWeather = this.config.weather ?? 'clear';
      if (this.weather !== fallbackWeather) {
        this.weather = fallbackWeather;
      }
      this.syncWeatherOptics();
    }
  }

  private updateJumbotronTexture(homeGoals: number, awayGoals: number, minutes: number) {
    if (!this.jumbotronCanvas || !this.jumbotronCtx || !this.jumbotronTex) return;
    const key = `${homeGoals}-${awayGoals}-${minutes}`;
    if (key === this.lastJumbotronKey) return;
    this.lastJumbotronKey = key;

    const ctx = this.jumbotronCtx;
    const w = this.jumbotronCanvas.width;
    const h = this.jumbotronCanvas.height;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070b12');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = this.config.competition.accentColor || '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = this.config.homeClub.colors.primary;
    ctx.fillRect(14, 14, 18, h - 28);
    ctx.fillStyle = this.config.awayClub.colors.primary;
    ctx.fillRect(w - 32, 14, 18, h - 28);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.config.competition.shortName.toUpperCase(), w / 2, 42);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(this.config.homeClub.shortName, w / 2 - 64, 138);
    ctx.textAlign = 'left';
    ctx.fillText(this.config.awayClub.shortName, w / 2 + 64, 138);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${homeGoals} - ${awayGoals}`, w / 2, 148);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${String(minutes).padStart(2, '0')}'`, w / 2, 214);

    this.jumbotronTex.needsUpdate = true;
  }

  private syncWeatherOptics() {
    const isRain = this.weather === 'rain' || this.currentLighting === 'heavy_rain';
    const isHeavyRain = this.currentLighting === 'heavy_rain';
    if (this.pitchMat) {
      this.pitchMat.roughness = isHeavyRain ? 0.30 : isRain ? 0.44 : 0.88;
      this.pitchMat.envMapIntensity = isHeavyRain ? 1.55 : isRain ? 1.35 : 0.65;
      this.pitchMat.needsUpdate = true;
    }
    if (this.rainMesh) {
      this.rainMesh.visible = isRain;
    }
  }

  public setHyperRealQuality(enabled: boolean) {
    this.hyperRealQuality = enabled;
    const pr = this.isSoftwareGl
      ? 1
      : enabled
      ? Math.min(window.devicePixelRatio, 2)
      : Math.min(window.devicePixelRatio, 1.25);
    this.renderer.setPixelRatio(pr);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = enabled;
    }
    this.emitHud();
  }

  public getHyperRealQuality(): boolean {
    return this.hyperRealQuality;
  }

  public setShowPitchIndicators(visible: boolean) {
    this.showPitchIndicators = visible;
    if (this.activeRing) this.activeRing.visible = visible;
    if (this.aimArrow) this.aimArrow.visible = visible;
  }

  private spawnPyroSmoke(team: 'home' | 'away', burstCount = 26) {
    const standOffset = this.config.customStadium?.architecture === 'arena_moderna' ? 2.5 : 0;
    const baseX = team === 'home' ? -PITCH_HALF_X - 10.5 - standOffset : PITCH_HALF_X + 10.5 + standOffset;
    for (let i = 0; i < burstCount; i++) {
      const p = this.pyroPool[this.pyroCursor];
      this.pyroCursor = (this.pyroCursor + 1) % this.pyroPool.length;
      const life = 2.6 + Math.random() * 1.8;
      p.life = life;
      p.maxLife = life;
      p.baseScale = 0.9 + Math.random() * 1.4;
      p.pos.set(
        baseX + (Math.random() - 0.5) * 4.5,
        3.2 + Math.random() * 2.2,
        (Math.random() - 0.5) * 32
      );
      p.vel.set(
        (team === 'home' ? 1 : -1) * (0.4 + Math.random() * 0.9),
        2.3 + Math.random() * 2.1,
        (Math.random() - 0.5) * 1.6
      );
    }
  }

  private stampTurfScar(x: number, z: number, facing: number, widthScale = 1.0) {
    if (!this.turfScarsMesh) return;
    if (Math.abs(x) > PITCH_HALF_X - 0.5 || Math.abs(z) > PITCH_HALF_Z - 0.5) return;
    const idx = this.turfScarCursor;
    this.turfScarCursor = (this.turfScarCursor + 1) % 80;
    _dummy.position.set(x, 0.012, z);
    _dummy.rotation.set(-Math.PI / 2, 0, -facing + Math.PI / 2);
    _dummy.scale.set(widthScale, 1 + Math.random() * 0.35, 1);
    _dummy.updateMatrix();
    this.turfScarsMesh.setMatrixAt(idx, _dummy.matrix);
    this.turfScarsMesh.instanceMatrix.needsUpdate = true;
  }

  public setTutorialActionListener(cb: ((action: TutorialActionType) => void) | null) {
    this.onTutorialAction = cb;
  }

  public resetTutorialActionTracking() {
    this.firedTutorialActions.clear();
  }

  private emitTutorialAction(action: TutorialActionType) {
    if (this.firedTutorialActions.has(action)) return;
    this.firedTutorialActions.add(action);
    this.onTutorialAction?.(action);
  }

  public setPreferredCelebrationStyle(style: FcCelebrationStyle | 'auto') {
    this.preferredCelebrationStyle = style;
    this.emitTutorialAction('celebrate');
  }

  private fireTrophyConfettiVolley(side: 'home' | 'away', strength = 1.0) {
    const champClub = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const pCol = new THREE.Color(champClub.colors.primary || '#fbbf24');
    const sCol = new THREE.Color(champClub.colors.secondary || '#ffffff');
    const goldA = new THREE.Color('#fde047');
    const goldB = new THREE.Color('#fbbf24');
    this.trophySpotClubColor.copy(pCol);

    if (this.trophyCeremonyRingB) {
      (this.trophyCeremonyRingB.material as THREE.MeshBasicMaterial).color.copy(pCol);
    }
    if (this.trophyCeremonyBeams.length > 1) {
      this.trophyCeremonyBeams[1].mat.color.copy(pCol);
    }

    // Fire 3D confetti cannons from both the touchline trophy podium and center circle
    for (let i = 0; i < this.confettiPool.length; i++) {
      const c = this.confettiPool[i];
      const atTrophy = i % 2 === 0;
      if (atTrophy) {
        c.pos.set(
          -PITCH_HALF_X + 4.8 + (Math.random() - 0.5) * 1.8,
          1.2 + Math.random() * 0.9,
          PITCH_HALF_Z + 2.35 + (Math.random() - 0.5) * 1.6
        );
        c.vel.set(
          (Math.random() - 0.5) * 8.4 * strength,
          (6.6 + Math.random() * 7.2) * strength,
          (Math.random() - 0.5) * 8.4 * strength
        );
      } else {
        c.pos.set((Math.random() - 0.5) * 9, 1.0 + Math.random() * 1.8, (Math.random() - 0.5) * 9);
        c.vel.set(
          (Math.random() - 0.5) * 12.2 * strength,
          (7.2 + Math.random() * 7.8) * strength,
          (Math.random() - 0.5) * 12.2 * strength
        );
      }
      c.life = (3.8 + Math.random() * 1.5) * Math.max(0.8, strength);
      const colChoice = i % 4 === 0 ? pCol : i % 4 === 1 ? sCol : i % 4 === 2 ? goldA : goldB;
      this.confettiMesh.setColorAt(i, colChoice);
    }
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.confettiDirtyFlush = true;
  }

  public triggerTrophyLiftCeremony(winnerSide?: 'home' | 'away') {
    this.trophyCeremonyDuration = 8.8;
    this.trophyLiftTimer = this.trophyCeremonyDuration;
    this.trophySecondVolleyFired = false;
    this.trophyAnthemFired = false;
    this.crowdJumpBoost = Math.max(this.crowdJumpBoost, 1.8);
    if (this.decisiveEntranceActive) {
      this.tifoDisplayAmount = Math.max(this.tifoDisplayAmount, 0.95);
    }

    const side =
      winnerSide ??
      (this.stats.homeGoals > this.stats.awayGoals
        ? 'home'
        : this.stats.awayGoals > this.stats.homeGoals
        ? 'away'
        : this.userSide);
    this.trophyWinnerSide = side;

    // Select winning team's captain and assign ALL players to an organic semicircle around the podium
    const podX = this.trophyPodiumWorldPos.x;
    const podZ = this.trophyPodiumWorldPos.z;
    const winningIndices: number[] = [];
    let bestCapIdx = -1;
    let bestCapScore = -1;
    for (let i = 0; i < this.players.length; i++) {
      const pl = this.players[i];
      if (pl.team !== side) continue;
      winningIndices.push(i);
      const capScore = (pl.data.rating ?? 70) + (pl.role === 'mid' || pl.role === 'def' ? 6 : 0) + (pl.data.number === 10 || pl.data.number === 1 ? 3 : 0);
      if (capScore > bestCapScore) {
        bestCapScore = capScore;
        bestCapIdx = i;
      }
    }
    this.trophyCaptainIndex = bestCapIdx;
    this.trophyPlayerSlots.clear();

    // Captain stands right behind the podium facing the ceremony camera (-Z/+X)
    const faceAngleToCam = Math.atan2(3.8, -8.5);
    if (bestCapIdx >= 0) {
      this.trophyPlayerSlots.set(bestCapIdx, {
        x: podX,
        z: podZ - 0.95,
        facing: faceAngleToCam,
      });
    }

    // Gather EVERY teammate in a realistic two-row semicircle BEHIND & BESIDE the captain framing him to the camera!
    const mates = winningIndices.filter((i) => i !== bestCapIdx);
    mates.forEach((pIdx, mOrder) => {
      const half = Math.ceil(mates.length / 2);
      const isBackRow = mOrder >= half;
      const rowListCount = isBackRow ? mates.length - half : half;
      const rowIdx = isBackRow ? mOrder - half : mOrder;
      const spread = rowListCount > 1 ? rowIdx / (rowListCount - 1) - 0.5 : 0;
      const angle = spread * Math.PI * (isBackRow ? 0.96 : 0.86);
      const radius = isBackRow ? 4.0 : 2.55;
      const slotX = podX + Math.sin(angle) * radius;
      const slotZ = podZ - 0.45 + Math.cos(angle) * radius * 0.55 + (isBackRow ? 0.85 : 0.15);
      this.trophyPlayerSlots.set(pIdx, {
        x: THREE.MathUtils.clamp(slotX, -PITCH_HALF_X + 1.2, PITCH_HALF_X - 1.2),
        z: THREE.MathUtils.clamp(slotZ, -PITCH_HALF_Z + 1.2, PITCH_HALF_Z + 3.8),
        facing: Math.atan2(podX + 3.8 - slotX, podZ - 8.5 - slotZ),
      });
    });

    this.fireTrophyConfettiVolley(side, 1.05);
    this.configureChampionPaperRain(side, true);
    this.fireworkRocketCooldown = 0.05;
    this.launchFireworkRocket(-7.5);
    this.launchFireworkRocket(8.5);
    audioSynth.playTrophyLiftFanfare();
  }

  private configureChampionPaperRain(side: 'home' | 'away', seedInitial = false) {
    const champClub = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const pCol = new THREE.Color(champClub.colors.primary || '#fbbf24');
    const sCol = new THREE.Color(champClub.colors.secondary || '#ffffff');
    this.fireworkPrimaryColor.copy(pCol);
    this.fireworkSecondaryColor.copy(sCol);

    for (let i = 0; i < this.paperRainPool.length; i++) {
      const mod = i % 10;
      const col = mod < 5 ? pCol : mod < 8 ? sCol : mod === 8 ? _fwColorWhite : _fwColorGold;
      this.paperRainMesh.setColorAt(i, col);
      if (seedInitial && i < 140) {
        this.spawnSinglePaperRain(i, 4.5 + Math.random() * 11.5);
      }
    }
    if (this.paperRainMesh.instanceColor) {
      this.paperRainMesh.instanceColor.needsUpdate = true;
    }
    this.paperRainDirtyFlush = true;
  }

  private spawnSinglePaperRain(index: number, startY?: number) {
    const p = this.paperRainPool[index];
    const podX = this.trophyPodiumWorldPos.x;
    const podZ = this.trophyPodiumWorldPos.z;
    p.pos.set(
      podX + (Math.random() - 0.5) * 24,
      startY ?? 9.5 + Math.random() * 6.5,
      podZ + (Math.random() - 0.5) * 14
    );
    p.vel.set(
      (Math.random() - 0.5) * 1.15,
      -(1.1 + Math.random() * 1.45),
      (Math.random() - 0.5) * 1.15
    );
    p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.rotSpeed.set(
      (Math.random() - 0.5) * 7.5,
      (Math.random() - 0.5) * 7.5,
      (Math.random() - 0.5) * 6.5
    );
    p.life = 5.4 + Math.random() * 2.2;
  }

  private launchFireworkRocket(offsetX?: number) {
    const podX = this.trophyPodiumWorldPos.x;
    const podZ = this.trophyPodiumWorldPos.z;
    const rx = podX + (offsetX ?? (Math.random() - 0.5) * 32);
    const rz = podZ + 11.5 + Math.random() * 13.5;
    const targetY = 11.2 + Math.random() * 8.2;
    const usePrimary = this.fireworkRockets.length % 2 === 0;
    const colA = usePrimary ? this.fireworkPrimaryColor.clone() : this.fireworkSecondaryColor.clone();
    const colB = usePrimary ? _fwColorGold.clone() : this.fireworkPrimaryColor.clone();
    this.fireworkRockets.push({
      pos: new THREE.Vector3(rx, 2.2, rz),
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, 15.5 + Math.random() * 4.5, (Math.random() - 0.5) * 1.8),
      targetY,
      color: colA,
      secondary: colB,
      trailTimer: 0,
    });
  }

  private spawnFireworkBurst(x: number, y: number, z: number, colA: THREE.Color, colB: THREE.Color, count = 56) {
    for (let i = 0; i < count; i++) {
      const idx = this.fireworkCursor % this.fireworkPool.length;
      this.fireworkCursor++;
      const fp = this.fireworkPool[idx];
      // Golden-sphere radial burst for authentic chrysanthemum/peony firework shell
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + Math.random() * 0.25;
      const speed = (6.8 + Math.random() * 5.2) * (i % 4 === 0 ? 0.62 : 1.0);
      fp.pos.set(x, y, z);
      fp.vel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 1.1,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      fp.maxLife = 1.15 + Math.random() * 0.72;
      fp.life = fp.maxLife;
      fp.size = 0.85 + Math.random() * 0.85;
      fp.drag = 0.26;
      fp.gravity = 4.1;
      _fwColorTmp.copy(i % 5 === 0 ? _fwColorWhite : i % 3 === 0 ? colB : colA);
      this.fireworkMesh.setColorAt(idx, _fwColorTmp);
    }
    if (this.fireworkMesh.instanceColor) this.fireworkMesh.instanceColor.needsUpdate = true;
    this.fireworkDirtyFlush = true;

    if (this.fireworkFlashLight) {
      this.fireworkFlashLight.position.set(x, y, z);
      this.fireworkFlashLight.color.copy(colA);
      this.fireworkFlashLight.intensity = 18;
    }
  }

  private pickFcCelebration(scorer: SimPlayer): { style: FcCelebrationStyle; label: string } {
    if (
      scorer.team === this.userSide &&
      this.preferredCelebrationStyle !== 'auto'
    ) {
      const chosen = CELEBRATION_CATALOG.find((c) => c.id === this.preferredCelebrationStyle);
      if (chosen) {
        return {
          style: chosen.id,
          label: `${chosen.label} (${chosen.inspiredBy})`,
        };
      }
    }
    if (scorer.data.celebrationStyle) {
      const playerChoice = CELEBRATION_CATALOG.find(
        (c) => c.id === scorer.data.celebrationStyle
      );
      if (playerChoice) {
        return {
          style: playerChoice.id,
          label: `${playerChoice.label} (${playerChoice.inspiredBy})`,
        };
      }
    }
    const hash =
      (scorer.data.name.length + scorer.data.number + this.stats.homeGoals + this.stats.awayGoals) %
      CELEBRATION_CATALOG.length;
    const picked = CELEBRATION_CATALOG[hash];
    return {
      style: picked.id,
      label: `${picked.label} (${picked.inspiredBy})`,
    };
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
  }

  public setBroadcastStyle(style: BroadcastStyle) {
    this.commentaryEngine.setStyle(style);
  }

  public setCommentarySpeech(enabled: boolean) {
    this.commentaryEngine.setSpeechEnabled(enabled);
  }

  public setAiNarrationEnabled(enabled: boolean) {
    this.commentaryEngine.setAiNarrationEnabled(enabled);
    if (!enabled) this.aiNarrationError = null;
    if (!this.disposed) this.emitHud();
  }

  public setCommentaryVoiceRate(scale: number) {
    this.commentaryEngine.setVoiceRateScale(scale);
  }

  public setCommentaryVoiceUri(uri: string | null) {
    this.commentaryEngine.setPreferredVoiceUri(uri);
  }

  public getAvailablePtVoices(): SpeechSynthesisVoice[] {
    return this.commentaryEngine.getAvailablePtVoices();
  }

  public testNarratorVoice() {
    this.commentaryEngine.testNarratorVoice();
  }

  public setControlBindings(bindings: ControlBindings) {
    this.controlBindings = { ...DEFAULT_CONTROL_BINDINGS, ...bindings };
  }

  public setInputSuspended(suspended: boolean) {
    this.inputSuspended = suspended;
    if (suspended) {
      this.heldKeys.clear();
      this.shieldingActive = false;
      this.chargingShot = false;
      this.shotPower = 0;
    }
  }

  public setIntroHold(hold: boolean) {
    this.introHold = hold;
    this.emitHud();
  }

  public skipIntro() {
    if (this.phase !== 'intro') return;
    this.introTimer = 0;
    this.introHold = false;
    this.phase = 'kickoff';
    this.kickoffTimer = 0.45;
    this.spawnPyroSmoke('home', 20);
    this.spawnPyroSmoke('away', 20);
    audioSynth.stopAnthem();
    audioSynth.playWhistle('kickoff');
    this.pushCommentary('kickoff', 'home');
    this.emitHud();
  }

  public playAnthem(
    anthem: ClubAnthem,
    side: 'home' | 'away' = 'home'
  ): Promise<'real' | 'synth' | 'muted'> {
    this.activeChantTitle = `${anthem.title} · ${anthem.lyrics[0] ?? anthem.chantName}`;
    this.activeChantSituation = 'geral';
    this.chantBannerTimer = 14.0;
    this.crowdJumpBoost = 0.92;
    const activeClub = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const playPromise = audioSynth.playRealAnthem({
      audioKey: anthem.audioKey ?? anthem.id,
      query: anthem.title,
      melodyHz: anthem.melodyHz,
      bpm: anthem.bpm,
      fallbackNational: anthem.category === 'nacional',
      preferSynth: anthem.preferSynth,
      meta: {
        title: anthem.title,
        subtitle: anthem.subtitle || anthem.chantName || activeClub.name,
        clubId: anthem.category === 'clube' ? activeClub.id : null,
        lyrics: anthem.lyrics,
      },
    });
    this.pushCommentary('chant', side, { chantTitle: anthem.title });
    this.emitHud();
    return playPromise;
  }

  public triggerNationalAnthem() {
    this.playAnthem(BRAZIL_NATIONAL_ANTHEMS[0], 'home');
  }

  public triggerStateAnthem(stateCode?: string) {
    const anthem = getStateAnthem(stateCode ?? this.config.homeClub.state);
    this.playAnthem(anthem, 'home');
  }

  public triggerClubAnthem(side: 'home' | 'away' = 'home') {
    const club = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const anthem = getClubAnthem(club);
    this.playAnthem(anthem, side);
  }

  public triggerTorcidaChant(
    side: 'home' | 'away' = 'home',
    song?: ClubTorcidaSong,
    clubOverride?: Club
  ): Promise<'real' | 'synth' | 'muted'> {
    const club = clubOverride ?? (side === 'home' ? this.config.homeClub : this.config.awayClub);
    const torcida = getClubTorcidaChant(club);
    let autoSong = song;
    if (!autoSong) {
      const playlist = getClubTorcidaPlaylist(club);
      const audioSongs = playlist.songs.filter((s) => Boolean(s.audioKey));
      const pool = audioSongs.length > 0 ? audioSongs : playlist.songs;
      if (pool.length > 0) {
        autoSong = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    const selectedTitle = autoSong?.title ?? torcida.chantTitle;
    const selectedLyrics = autoSong?.lyrics ?? torcida.lyrics;
    const selectedBpm = autoSong?.bpm ?? torcida.bpm;
    const selectedStyle = autoSong?.drumStyle ?? torcida.drumStyle;
    const selectedAudioKey = autoSong ? autoSong.audioKey : torcida.audioKey;
    const selectedSituation: ChantSituation = autoSong?.situation ?? 'geral';
    const selectedEnergy =
      selectedSituation === 'gol' ? 'goal' : selectedSituation === 'pressao' ? 'pressure' : 'normal';

    this.activeChantTitle = `${torcida.torcidaName} · ${selectedTitle} — "${selectedLyrics}"`;
    this.activeChantSituation = selectedSituation;
    this.chantBannerTimer = selectedAudioKey ? 18.0 : 9.0;
    this.crowdJumpBoost = selectedSituation === 'gol' ? 1.0 : selectedSituation === 'pressao' ? 0.96 : 0.92;
    this.autoChantCooldown = 32 + Math.random() * 12;

    const playPromise = audioSynth.playTorcidaSong({
      audioKey: selectedAudioKey,
      title: selectedTitle,
      bpm: selectedBpm,
      drumStyle: selectedStyle,
      motif: autoSong?.motif,
      energy: selectedEnergy,
      durationSec: selectedEnergy === 'goal' ? 9.2 : 8.4,
    });
    this.pushCommentary('chant', side, { chantTitle: `${torcida.torcidaName}: ${selectedTitle}` });
    this.emitHud();
    return playPromise;
  }

  public triggerGoalChant(side: 'home' | 'away'): Promise<'real' | 'synth' | 'muted'> {
    const mixer = audioSynth.getMixerSettings();
    if (!mixer.anthemsEnabled || !mixer.autoGoalChants || mixer.anthemVolume <= 0.01) {
      return Promise.resolve('muted');
    }
    const club = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const torcida = getClubTorcidaChant(club);
    const goalSong = getClubGoalChant(club);

    this.activeChantTitle = `${torcida.torcidaName} · ${goalSong.title} — "${goalSong.lyrics}"`;
    this.activeChantSituation = 'gol';
    this.chantBannerTimer = 9.5;
    this.crowdJumpBoost = 1.0;
    this.autoChantCooldown = 28 + Math.random() * 12;
    this.pressureChantCooldown = Math.max(this.pressureChantCooldown, 12);
    this.emitHud();

    return audioSynth.playTorcidaSong({
      title: goalSong.title,
      bpm: goalSong.bpm,
      drumStyle: goalSong.drumStyle,
      motif: goalSong.motif ?? 'ole_gol',
      energy: 'goal',
      durationSec: 8.8,
      skipStopNarration: true,
    });
  }

  public triggerPressureChant(
    side: 'home' | 'away',
    _reason: 'corner' | 'post' | 'save' | 'siege' | 'late_push'
  ): Promise<'real' | 'synth' | 'muted'> {
    const mixer = audioSynth.getMixerSettings();
    if (!mixer.anthemsEnabled || !mixer.autoPressureChants || mixer.anthemVolume <= 0.01) {
      return Promise.resolve('muted');
    }
    if (this.pressureChantCooldown > 0 || audioSynth.isChanting()) {
      return Promise.resolve('muted');
    }
    const club = side === 'home' ? this.config.homeClub : this.config.awayClub;
    const torcida = getClubTorcidaChant(club);
    const pressureSong = getClubPressureChant(club);

    this.activeChantTitle = `${torcida.torcidaName} · ${pressureSong.title} — "${pressureSong.lyrics}"`;
    this.activeChantSituation = 'pressao';
    this.chantBannerTimer = 8.4;
    this.crowdJumpBoost = Math.max(this.crowdJumpBoost, 0.88);
    this.pressureChantCooldown = 24 + Math.random() * 10;
    this.autoChantCooldown = Math.max(this.autoChantCooldown, 18);
    this.emitHud();

    return audioSynth.playTorcidaSong({
      title: pressureSong.title,
      bpm: pressureSong.bpm,
      drumStyle: pressureSong.drumStyle,
      motif: pressureSong.motif ?? 'caldeirao',
      energy: 'pressure',
      durationSec: 7.8,
      skipStopNarration: true,
    });
  }

  private scheduleGoalChant(side: 'home' | 'away') {
    if (this.goalChantTimer !== null) {
      window.clearTimeout(this.goalChantTimer);
      this.goalChantTimer = null;
    }
    this.goalChantTimer = window.setTimeout(() => {
      this.goalChantTimer = null;
      if (this.disposed) return;
      void this.triggerGoalChant(side);
    }, 380);
  }

  public stopCrowdAudio() {
    if (this.goalChantTimer !== null) {
      window.clearTimeout(this.goalChantTimer);
      this.goalChantTimer = null;
    }
    audioSynth.stopAnthem();
    this.chantBannerTimer = 0;
    this.activeChantTitle = '';
    this.activeChantSituation = 'geral';
    this.emitHud();
  }

  public setSimulationMode(enabled: boolean) {
    if (this.remoteMode) return;
    this.simulationMode = enabled;
    this.pendingAction = null;
    this.chargingShot = false;
    this.shotPower = 0;
    this.emitHud();
  }

  public setSimSpeed(speed: 1 | 2 | 4) {
    this.simSpeed = speed;
    this.emitHud();
  }

  public getBenchPlayers(team: 'home' | 'away' = this.userSide): SquadPlayer[] {
    return [...(team === 'home' ? this.homeBenchPool : this.awayBenchPool)];
  }

  public getActiveStarters(team: 'home' | 'away' = this.userSide): SquadPlayer[] {
    return this.players
      .filter((p) => p.team === team)
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((p) => p.data);
  }

  public substituteHomePlayer(outSlotIndex: number, incomingPlayer: SquadPlayer): boolean {
    return this.substitutePlayer(this.userSide, outSlotIndex, incomingPlayer);
  }

  public substitutePlayer(
    team: 'home' | 'away',
    outSlotIndex: number,
    incomingPlayer: SquadPlayer
  ): boolean {
    const used = team === 'home' ? this.subsUsedHome : this.subsUsedAway;
    if (used >= 5) return false;

    const simIdx = this.players.findIndex((p) => p.team === team && p.slotIndex === outSlotIndex);
    if (simIdx === -1) return false;
    const oldSim = this.players[simIdx];
    const outgoingName = oldSim.data.name;

    const club = team === 'home' ? this.config.homeClub : this.config.awayClub;
    const kitChoice = team === 'home' ? (this.config.homeKit ?? 'home') : (this.config.awayKit ?? 'away');

    // Rebuild 3D rig cleanly for the incoming substitute
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const kitColors = getClubKitColors(club, kitChoice);
    const newRig = buildPlayerRig(incomingPlayer, kitColors, shadowTex, maxAniso, !this.isSoftwareGl, { club, kitChoice });
    newRig.root.position.copy(oldSim.pos);
    newRig.root.rotation.y = oldSim.facing;

    this.scene.remove(oldSim.rig.root);
    this.scene.add(newRig.root);

    const pid = incomingPlayer.id ?? `${club.id}-sub-${incomingPlayer.number}-${Date.now()}`;
    oldSim.id = pid;
    oldSim.data = incomingPlayer;
    oldSim.rig = newRig;
    oldSim.stamina = 100;
    oldSim.bodyMass = this.computePlayerBodyMass(incomingPlayer, oldSim.role);
    oldSim.fallTimer = 0;
    oldSim.isShielding = false;
    oldSim.clothImpactPulse = 0;

    // Remove incoming player from bench pool
    const removeFromPool = (pool: SquadPlayer[]) => {
      const idx = pool.findIndex(
        (b) =>
          (incomingPlayer.id && b.id === incomingPlayer.id) ||
          (b.name === incomingPlayer.name && b.number === incomingPlayer.number)
      );
      if (idx !== -1) pool.splice(idx, 1);
    };
    if (team === 'home') {
      removeFromPool(this.homeBenchPool);
      this.subsUsedHome++;
    } else {
      removeFromPool(this.awayBenchPool);
      this.subsUsedAway++;
    }

    this.playerStatsMap[pid] = {
      playerId: pid,
      name: incomingPlayer.name,
      number: incomingPlayer.number,
      team,
      position: incomingPlayer.position,
      goals: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
      passesCompleted: 0,
      passesAttempted: 0,
      shots: 0,
      yellowCards: 0,
      redCards: 0,
      rating: 6.6,
      stamina: 100,
      subbedInMinute: this.getCurrentMatchMinute(),
      isDebutant: Boolean(incomingPlayer.isYouthGraduate && (incomingPlayer.careerStats?.matches ?? 0) === 0),
    };

    audioSynth.playSubChime();
    this.pushCommentary('sub', team, { playerName: outgoingName, playerInName: incomingPlayer.name });
    this.emitHud();
    return true;
  }

  private getCurrentMatchMinute(): number {
    const halfLength = Math.max(1, this.config.halfDurationSeconds);
    if (this.extraTime) {
      const etLen = Math.max(10, halfLength * 0.45);
      const frac = Math.min(1, this.elapsedHalfSeconds / etLen);
      return Math.floor(90 + frac * 30);
    }
    const frac = Math.min(1, this.elapsedHalfSeconds / halfLength);
    return this.remoteMode ? this.remoteClockMins : Math.floor((this.half === 1 ? 0 : 45) + frac * 45);
  }

  private pushCommentary(
    type: CommentaryEventType,
    team: 'home' | 'away',
    extra?: {
      playerName?: string;
      playerInName?: string;
      chantTitle?: string;
      secondYellow?: boolean;
      shotPower?: number;
      shotDistanceMeters?: number;
      tacticalSummary?: string;
    }
  ) {
    const club = team === 'home' ? this.config.homeClub : this.config.awayClub;
    const opp = team === 'home' ? this.config.awayClub : this.config.homeClub;
    const minute = this.getCurrentMatchMinute();
    const tactics = team === 'home' ? this.homeTactics : this.awayTactics;
    const line = this.commentaryEngine.generateLine(type, minute, {
      clubName: club.name,
      clubShortName: club.shortName,
      opponentName: opp.name,
      opponentShortName: opp.shortName,
      teamSide: team,
      stadiumName: this.config.customStadium?.name || this.config.homeClub.stadium,
      homeScore: this.stats.homeGoals,
      awayScore: this.stats.awayGoals,
      half: this.half,
      clockSeconds: Math.floor(this.elapsedHalfSeconds),
      halfDurationSeconds: this.config.halfDurationSeconds,
      homePossession: this.stats.homePossession,
      homeShots: this.stats.homeShots,
      awayShots: this.stats.awayShots,
      homeShotsOnTarget: this.stats.homeShotsOnTarget,
      awayShotsOnTarget: this.stats.awayShotsOnTarget,
      homeFouls: this.stats.homeFouls ?? 0,
      awayFouls: this.stats.awayFouls ?? 0,
      homeSaves: this.stats.homeSaves ?? 0,
      awaySaves: this.stats.awaySaves ?? 0,
      mentality: tactics.mentality,
      ...extra,
    });
    if (type !== 'chant') {
      this.lastCommentaryMatchMinute = minute;
    }
    this.commentaryFeed = [line, ...this.commentaryFeed].slice(0, 40);
  }

  public setHomeTactics(tactics: TeamTactics) {
    const targetTeam = this.userSide;
    const prev = targetTeam === 'home' ? this.homeTactics : this.awayTactics;
    if (targetTeam === 'home') this.homeTactics = tactics;
    else this.awayTactics = tactics;

    const dir = targetTeam === 'home' ? 1 : -1;
    const slots = FORMATIONS[tactics.formation];
    this.players.forEach((p) => {
      if (p.team === targetTeam) {
        const slot = slots[p.slotIndex % slots.length];
        p.baseAnchorX = slot.x * (PITCH_HALF_X - 2) * dir;
        p.baseAnchorZ = slot.z * (PITCH_HALF_Z - 2) * dir;
        p.role = slot.role;
      }
    });
    if (this.phase === 'intro' || this.phase === 'kickoff') {
      this.resetPositionsForKickoff('home');
    }

    if (prev.formation !== tactics.formation || prev.mentality !== tactics.mentality) {
      const club = targetTeam === 'home' ? this.config.homeClub : this.config.awayClub;
      const mentalityLabelMap: Record<TacticalMentality, string> = {
        defensive: 'Defensiva',
        balanced: 'Equilibrada',
        attacking: 'Ofensiva',
        high_press: 'Pressão Alta',
      };
      const changes: string[] = [];
      if (prev.formation !== tactics.formation) {
        changes.push(`esquema ${prev.formation} → ${tactics.formation}`);
      }
      if (prev.mentality !== tactics.mentality) {
        changes.push(`postura ${mentalityLabelMap[tactics.mentality]}`);
      }
      this.pushCommentary('tactics', targetTeam, {
        tacticalSummary: `Mudança tática no ${club.shortName}! Técnico ajusta para ${changes.join(' e ')}.`,
      });
    }
    this.emitHud();
  }

  public cycleHomeMentality(): TacticalMentality {
    const order: TacticalMentality[] = ['defensive', 'balanced', 'attacking', 'high_press'];
    const current = this.userSide === 'home' ? this.homeTactics : this.awayTactics;
    const idx = order.indexOf(current.mentality);
    const next = order[(idx + 1) % order.length];
    return this.setHomeMentality(next);
  }

  public setHomeMentality(next: TacticalMentality): TacticalMentality {
    const prev = this.userSide === 'home' ? this.homeTactics.mentality : this.awayTactics.mentality;
    if (this.userSide === 'home') {
      this.homeTactics = { ...this.homeTactics, mentality: next };
    } else {
      this.awayTactics = { ...this.awayTactics, mentality: next };
    }
    if (prev !== next) {
      const club = this.userSide === 'home' ? this.config.homeClub : this.config.awayClub;
      const labelMap: Record<TacticalMentality, string> = {
        defensive: 'Defensiva (linha baixa e contra-ataque)',
        balanced: 'Equilibrada (controle no meio-campo)',
        attacking: 'Ofensiva (laterais apoiando e pressão)',
        high_press: 'Pressão Alta (marcação sufocante na saída)',
      };
      this.pushCommentary('tactics', this.userSide, {
        tacticalSummary: `Instrução do banco no ${club.shortName}: equipe assume postura ${labelMap[next]}.`,
      });
    }
    this.emitHud();
    return next;
  }

  public setUserTacticalInstruction(key: keyof TacticalInstructions, value: boolean) {
    const current = this.userSide === 'home' ? this.homeTactics : this.awayTactics;
    const prevVal = Boolean(current.instructions?.[key]);
    const nextInstructions: TacticalInstructions = {
      ...(current.instructions ?? {}),
      [key]: value,
    };
    if (this.userSide === 'home') {
      this.homeTactics = { ...this.homeTactics, instructions: nextInstructions };
    } else {
      this.awayTactics = { ...this.awayTactics, instructions: nextInstructions };
    }
    if (prevVal !== value) {
      const club = this.userSide === 'home' ? this.config.homeClub : this.config.awayClub;
      const instrLabels: Record<keyof TacticalInstructions, string> = {
        tightMarking: 'marcação individual',
        overlapFullbacks: 'ultrapassagem dos laterais',
        fastCounter: 'contra-ataque rápido',
      };
      const label = instrLabels[key] ?? String(key);
      this.pushCommentary('tactics', this.userSide, {
        tacticalSummary: `Prancheta do ${club.shortName}: ${value ? 'ativada' : 'desativada'} a instrução de ${label}.`,
      });
    }
    this.emitHud();
  }

  public setUserTempoWidth(field: 'tempo' | 'width', val: TacticalTempo | TacticalWidth) {
    const current = this.userSide === 'home' ? this.homeTactics : this.awayTactics;
    const prevVal = current[field];
    if (this.userSide === 'home') {
      this.homeTactics = { ...this.homeTactics, [field]: val };
    } else {
      this.awayTactics = { ...this.awayTactics, [field]: val };
    }
    if (prevVal !== val) {
      const club = this.userSide === 'home' ? this.config.homeClub : this.config.awayClub;
      const labelMap: Record<string, string> = {
        slow: 'cadenciado',
        balanced: 'equilibrado',
        fast: 'acelerado',
        narrow: 'compacto pelo centro',
        wide: 'aberto pelas laterais',
      };
      const fieldName = field === 'tempo' ? 'Ritmo de jogo' : 'Amplitude tática';
      this.pushCommentary('tactics', this.userSide, {
        tacticalSummary: `${fieldName} no ${club.shortName}: ajustado para ${labelMap[val] ?? val}.`,
      });
    }
    this.emitHud();
  }

  public setWeather(w: 'clear' | 'rain' | 'hot') {
    this.weather = w;
    this.syncWeatherOptics();
    this.emitHud();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused && this.phase === 'playing') {
      this.phase = 'paused';
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.emitHud();
  }

  public resumeSecondHalf() {
    if (this.phase !== 'halftime') return;
    this.half = 2;
    this.elapsedHalfSeconds = 0;
    this.resetPositionsForKickoff('away');
    this.phase = 'kickoff';
    this.kickoffTimer = 1.0;

    // #507: AI losing by >= 2 goals shifts to ultra high-press comeback mentality
    const aiSide: 'home' | 'away' = this.userSide === 'home' ? 'away' : 'home';
    const aiGoals = aiSide === 'home' ? this.stats.homeGoals : this.stats.awayGoals;
    const userGoals = this.userSide === 'home' ? this.stats.homeGoals : this.stats.awayGoals;
    if (userGoals - aiGoals >= 2 && !this.aiComebackSwitched) {
      this.aiComebackSwitched = true;
      const aiClub = aiSide === 'home' ? this.config.homeClub : this.config.awayClub;
      if (aiSide === 'home') {
        this.homeTactics = { ...this.homeTactics, mentality: 'high_press', tempo: 'fast', pressing: 88, lineHeight: 76 };
      } else {
        this.awayTactics = { ...this.awayTactics, mentality: 'high_press', tempo: 'fast', pressing: 88, lineHeight: 76 };
      }
      this.inMatchAlert = `${aiClub.shortName} volta em Pressão Total buscando a virada!`;
      this.inMatchAlertTimer = 4.2;
    }

    audioSynth.playWhistle('kickoff');
    this.pushCommentary('kickoff', 'away');
    this.emitHud();
  }

  public startExtraTime() {
    if (this.phase !== 'fulltime' || this.extraTime) return;
    this.extraTime = true;
    this.stats.extraTimePlayed = true;
    this.elapsedHalfSeconds = 0;
    this.players.forEach((p) => {
      if (p.role !== 'gk') {
        p.stamina = Math.min(100, p.stamina + 14);
      }
    });
    this.resetPositionsForKickoff(this.userSide);
    this.phase = 'kickoff';
    this.kickoffTimer = 1.0;
    this.inMatchAlert = 'PRORROGAÇÃO INICIADA (90’ → 120’)!';
    this.inMatchAlertTimer = 3.8;
    audioSynth.playWhistle('kickoff');
    this.pushCommentary('kickoff', this.userSide);
    this.emitHud();
  }

  public getPenaltyTakers(team: 'home' | 'away'): SquadPlayer[] {
    return this.players
      .filter((p) => p.team === team && p.role !== 'gk')
      .map((p) => p.data)
      .sort((a, b) => b.shooting - a.shooting)
      .slice(0, 6);
  }

  public triggerSkillMove() {
    if (this.remoteMode || this.phase !== 'playing') return;
    const active = this.players[this.activeUserIndex];
    if (!active || active.fallTimer > 0 || active.pos.distanceTo(this.ballPos) > 4.2) return;
    this.skillBurstTimer = 0.62;
    this.skillBurstPlayerId = active.id;
    const dirX = Math.sin(active.facing);
    const dirZ = Math.cos(active.facing);
    const perpX = Math.cos(active.facing);
    const perpZ = -Math.sin(active.facing);
    const sideSign = ((active.slotIndex + Math.round(this.elapsedHalfSeconds * 10)) % 2 === 0 ? 1 : -1);
    const dribRatio = (active.data.dribbling ?? 75) / 100;
    const burstSpeed = 10.6 + dribRatio * 3.0;
    active.vel.set(dirX * burstSpeed + perpX * sideSign * 2.8, 0, dirZ * burstSpeed + perpZ * sideSign * 2.8);
    this.ballPos.set(
      active.pos.x + dirX * 0.92 + perpX * sideSign * 0.25,
      BALL_RADIUS,
      active.pos.z + dirZ * 0.92 + perpZ * sideSign * 0.25
    );
    this.ballVel.set(dirX * (burstSpeed + 1.4), 0, dirZ * (burstSpeed + 1.4));
    this.lastTouchTeam = active.team;
    this.lastTouchPlayer = active;
    // Skill fake can leave a nearby opponent off-balance
    for (let i = 0; i < this.players.length; i++) {
      const opp = this.players[i];
      if (opp.team === active.team || opp.fallTimer > 0) continue;
      if (opp.pos.distanceTo(active.pos) < 2.2) {
        const beatChance = THREE.MathUtils.clamp(0.45 + dribRatio * 0.42 - (opp.data.defending ?? 70) / 260, 0.25, 0.85);
        if (Math.random() < beatChance) {
          opp.offBalanceTimer = 0.58;
          opp.offBalanceDir = sideSign;
        }
      }
    }
    this.spawnTurfSpray(active.pos.x, active.pos.z, -dirX, -dirZ, 8, 2.2);
    audioSynth.playKick(0.4);
    this.emitTutorialAction('skill');
  }

  public setShielding(active: boolean) {
    this.shieldingActive = active;
    if (active) this.emitTutorialAction('shield');
  }

  public triggerBallTrap() {
    if (this.remoteMode || this.phase !== 'playing') return;
    const active = this.players[this.activeUserIndex];
    if (!active || active.fallTimer > 0) return;
    const dist = active.pos.distanceTo(this.ballPos);
    if (dist > 3.9 || this.ballPos.y > 2.6) return;

    const { ix, iz } = this.getUserInputVector();
    let dirX = Math.sin(active.facing);
    let dirZ = Math.cos(active.facing);
    const len = Math.hypot(ix, iz);
    if (len > 0.15) {
      dirX = ix / len;
      dirZ = iz / len;
      active.facing = Math.atan2(dirX, dirZ);
    }

    const dribQuality = (active.data.dribbling ?? 75) / 100;
    const touchDist = THREE.MathUtils.lerp(0.95, 0.58, dribQuality);
    this.ballPos.set(active.pos.x + dirX * touchDist, BALL_RADIUS, active.pos.z + dirZ * touchDist);
    this.ballVel.set(dirX * 3.8, 0, dirZ * 3.8);
    this.ballSpin.set(0, 0, 0);

    active.trapAnimTimer = 0.30;
    this.kickLockTimer = 0.12;
    this.lastTouchTeam = active.team;
    this.lastTouchPlayer = active;
    audioSynth.playKick(0.28);
    this.emitTutorialAction('trap');
  }

  public triggerBodyDuel() {
    if (this.remoteMode || this.phase !== 'playing') return;
    const active = this.players[this.activeUserIndex];
    if (!active || active.fallTimer > 0 || active.bodyDuelCooldown > 0) return;
    active.bodyDuelCooldown = 0.45;
    active.bodyDuelAnimTimer = 0.34;
    this.emitTutorialAction('duel');

    let nearestOpp: SimPlayer | null = null;
    let nearestDist = 2.45;
    for (let i = 0; i < this.players.length; i++) {
      const opp = this.players[i];
      if (opp.team === active.team || opp.fallTimer > 0) continue;
      const d = active.pos.distanceTo(opp.pos);
      if (d < nearestDist) {
        nearestDist = d;
        nearestOpp = opp;
      }
    }

    if (!nearestOpp) {
      // Shoulder charge forward burst toward ball/space
      _v1.set(Math.sin(active.facing), 0, Math.cos(active.facing));
      active.vel.addScaledVector(_v1, 3.4);
      active.clothImpactPulse = 0.55;
      return;
    }

    _v1.subVectors(nearestOpp.pos, active.pos).setY(0);
    if (_v1.lengthSq() > 0.0001) _v1.normalize();
    active.facing = Math.atan2(_v1.x, _v1.z);
    active.vel.addScaledVector(_v1, 3.6);
    active.clothImpactPulse = 1.0;
    nearestOpp.clothImpactPulse = 1.0;
    this.spawnTurfSpray(
      (active.pos.x + nearestOpp.pos.x) * 0.5,
      (active.pos.z + nearestOpp.pos.z) * 0.5,
      -_v1.x,
      -_v1.z,
      8,
      2.6
    );

    const activePower =
      active.bodyMass *
      (0.84 + (active.data.physical ?? 74) / 220) *
      (1 + Math.min(0.35, active.vel.length() * 0.04)) *
      (active.isShielding ? 1.18 : 1.0);
    const oppPower =
      nearestOpp.bodyMass *
      (0.84 + (nearestOpp.data.physical ?? 74) / 220) *
      (nearestOpp.isShielding ? 1.26 : 1.0);

    const diff = activePower - oppPower;
    if (diff >= -0.06) {
      nearestOpp.vel.addScaledVector(_v1, 4.4 + Math.max(0, diff) * 5.0);
      if (diff > 0.22) {
        nearestOpp.fallDuration = 1.0;
        nearestOpp.fallTimer = 1.0;
        nearestOpp.fallDir = nearestOpp.pos.z >= active.pos.z ? 1 : -1;
        this.stampTurfScar(nearestOpp.pos.x, nearestOpp.pos.z, active.facing, 1.2);
      } else {
        nearestOpp.offBalanceTimer = 0.65;
        nearestOpp.offBalanceDir = nearestOpp.pos.z >= active.pos.z ? 1 : -1;
      }

      if (nearestOpp === this.lastTouchPlayer && active.pos.distanceTo(this.ballPos) < 2.6) {
        this.ballPos.set(
          active.pos.x + _v1.x * 0.72,
          BALL_RADIUS,
          active.pos.z + _v1.z * 0.72
        );
        this.ballVel.set(_v1.x * 5.6, 0, _v1.z * 5.6);
        this.lastTouchTeam = active.team;
        this.lastTouchPlayer = active;
      }
      audioSynth.playKick(0.36);

      // Check reckless behind-the-back push
      const oppFwdX = Math.sin(nearestOpp.facing);
      const oppFwdZ = Math.cos(nearestOpp.facing);
      const fromBehind = oppFwdX * _v1.x + oppFwdZ * _v1.z > 0.45;
      const refMult =
        this.refereeStrictness === 'strict' ? 1.35 : this.refereeStrictness === 'lenient' ? 0.65 : 1.0;
      if (fromBehind && diff > 0.28 && Math.random() < 0.26 * refMult) {
        if (active.team === 'home') this.stats.homeFouls = (this.stats.homeFouls ?? 0) + 1;
        else this.stats.awayFouls = (this.stats.awayFouls ?? 0) + 1;
        audioSynth.playWhistle('short');
        this.pushCommentary('foul', active.team, { playerName: active.data.name });
      }
    } else {
      active.offBalanceTimer = 0.52;
      active.offBalanceDir = active.pos.z >= nearestOpp.pos.z ? 1 : -1;
      active.vel.addScaledVector(_v1, -2.8);
    }
  }

  public triggerFinesseShot() {
    if (this.remoteMode || this.phase !== 'playing') return;
    const active = this.players[this.activeUserIndex];
    if (!active || active.fallTimer > 0) return;
    if (active.pos.distanceTo(this.ballPos) <= 3.6 && this.kickLockTimer <= 0) {
      this.performShot(active, 0.72, true);
    } else {
      this.pendingAction = { type: 'shot', power: 0.72, timer: 0.55 };
    }
  }

  public setVirtualInput(x: number, z: number, sprint: boolean) {
    this.virtualMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMove.z = THREE.MathUtils.clamp(z, -1, 1);
    this.virtualMove.sprint = sprint;
    if (this.phase === 'kickoff' && Math.hypot(x, z) > 0.2 && !this.remoteMode) {
      this.kickoffTimer = 0;
      this.phase = 'playing';
    }
  }

  private isFallbackFree(code: string, action: keyof ControlBindings): boolean {
    const entries = Object.entries(this.controlBindings) as [keyof ControlBindings, string | undefined][];
    return !entries.some(([k, v]) => k !== action && v === code);
  }

  private getUserInputVector(): { ix: number; iz: number; sprint: boolean } {
    let ix = this.virtualMove.x;
    let iz = this.virtualMove.z;
    if (
      this.heldKeys.has(this.controlBindings.up) ||
      (this.isFallbackFree('ArrowUp', 'up') && this.heldKeys.has('ArrowUp'))
    ) {
      iz -= 1;
    }
    if (
      this.heldKeys.has(this.controlBindings.down) ||
      (this.isFallbackFree('ArrowDown', 'down') && this.heldKeys.has('ArrowDown'))
    ) {
      iz += 1;
    }
    if (
      this.heldKeys.has(this.controlBindings.left) ||
      (this.isFallbackFree('ArrowLeft', 'left') && this.heldKeys.has('ArrowLeft'))
    ) {
      ix -= 1;
    }
    if (
      this.heldKeys.has(this.controlBindings.right) ||
      (this.isFallbackFree('ArrowRight', 'right') && this.heldKeys.has('ArrowRight'))
    ) {
      ix += 1;
    }
    const sprint =
      this.virtualMove.sprint ||
      this.heldKeys.has(this.controlBindings.sprint) ||
      (this.isFallbackFree('ShiftRight', 'sprint') && this.heldKeys.has('ShiftRight'));
    return { ix, iz, sprint };
  }

  public triggerPassOrSwitch() {
    if (this.remoteMode) {
      this.pendingRemotePass = true;
      return;
    }
    if (this.phase === 'kickoff') {
      this.kickoffTimer = 0;
      this.phase = 'playing';
    }
    if (this.phase !== 'playing') return;

    const active = this.players[this.activeUserIndex];
    const distToBall = active.pos.distanceTo(this.ballPos);
    if (distToBall <= 3.25) {
      this.pendingAction = null;
      this.performPass(active, false);
    } else if (this.lockedPlayerId) {
      // In Player Lock mode, pressing Pass off-ball calls for a pass from the teammate holding the ball
      if (this.callForPassCooldown <= 0) {
        const carrier = this.players
          .filter((p) => p.team === this.userSide && p !== active)
          .sort((a, b) => a.pos.distanceTo(this.ballPos) - b.pos.distanceTo(this.ballPos))[0];
        if (carrier && carrier.pos.distanceTo(this.ballPos) <= 4.8 && this.kickLockTimer <= 0) {
          this.callForPassCooldown = 0.75;
          this.performPass(carrier, false, active);
        } else if (distToBall <= 6.8 && (this.lastTouchTeam === this.userSide || distToBall <= 5.2)) {
          this.pendingAction = { type: 'pass', power: 0, timer: 0.5 };
        }
      }
    } else if (distToBall <= 7.2 && (this.lastTouchTeam === this.userSide || distToBall <= 5.6)) {
      this.pendingAction = { type: 'pass', power: 0, timer: 0.55 };
    } else {
      this.switchToNearestHomePlayer();
    }
  }

  public triggerThroughBall() {
    if (this.remoteMode) {
      this.pendingRemoteThrough = true;
      return;
    }
    if (this.phase === 'kickoff') {
      this.kickoffTimer = 0;
      this.phase = 'playing';
    }
    if (this.phase !== 'playing') return;

    const active = this.players[this.activeUserIndex];
    const distToBall = active.pos.distanceTo(this.ballPos);
    if (distToBall <= 3.25) {
      this.pendingAction = null;
      this.performPass(active, true);
    } else if (distToBall <= 7.2 && (this.lastTouchTeam === this.userSide || distToBall <= 5.6)) {
      this.pendingAction = { type: 'through', power: 0, timer: 0.55 };
    } else {
      this.attemptTackle(active);
    }
  }

  public startChargingShot() {
    if (this.phase === 'kickoff' && !this.remoteMode) {
      this.kickoffTimer = 0;
      this.phase = 'playing';
    }
    if (this.phase !== 'playing' && !this.remoteMode) return;

    const active = this.players[this.activeUserIndex];
    const distToBall = active.pos.distanceTo(this.ballPos);
    if (this.remoteMode || distToBall <= 7.5 || this.lastTouchTeam === this.userSide) {
      this.chargingShot = true;
      this.shotPower = Math.max(this.shotPower, 0.34);
    } else {
      this.attemptTackle(active);
    }
  }

  public releaseShotCharge() {
    if (!this.chargingShot) return;
    this.chargingShot = false;
    const pwr = Math.max(0.42, this.shotPower);
    this.shotPower = 0;

    if (this.remoteMode) {
      this.pendingRemoteShot = pwr;
      return;
    }
    if (this.phase !== 'playing') return;

    const active = this.players[this.activeUserIndex];
    const distToBall = active.pos.distanceTo(this.ballPos);
    if (distToBall <= 3.45) {
      this.pendingAction = null;
      this.performShot(active, pwr);
    } else if (distToBall <= 8.0) {
      this.pendingAction = { type: 'shot', power: pwr, timer: 0.6 };
    } else {
      this.attemptTackle(active);
    }
  }

  public triggerQuickShot(power = 0.82) {
    if (this.remoteMode) {
      this.pendingRemoteShot = power;
      return;
    }
    if (this.phase === 'kickoff') {
      this.kickoffTimer = 0;
      this.phase = 'playing';
    }
    if (this.phase !== 'playing') return;

    const active = this.players[this.activeUserIndex];
    const distToBall = active.pos.distanceTo(this.ballPos);
    if (distToBall <= 3.45) {
      this.pendingAction = null;
      this.performShot(active, power);
    } else if (distToBall <= 8.0) {
      this.pendingAction = { type: 'shot', power, timer: 0.6 };
    } else {
      this.attemptTackle(active);
    }
  }

  private resetPositionsForKickoff(kickoffTeam: 'home' | 'away') {
    this.ballPos.set(0, BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);

    for (const p of this.players) {
      const dir = p.team === 'home' ? 1 : -1;
      // Keep inside own half at kickoff
      let kx = p.baseAnchorX;
      if (p.team === 'home' && kx > -1.5) kx = -3.2;
      if (p.team === 'away' && kx < 1.5) kx = 3.2;
      p.pos.set(kx, 0, p.baseAnchorZ);
      p.vel.set(0, 0, 0);
      p.facing = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // Place kickoff striker near center spot
    const kickoffStriker = this.players.find((p) => p.team === kickoffTeam && p.slotIndex === 10);
    if (kickoffStriker) {
      kickoffStriker.pos.set(kickoffTeam === 'home' ? -0.9 : 0.9, 0, 0);
    }
    const lockIdx = this.getLockedUserIndex();
    if (lockIdx !== -1) {
      this.activeUserIndex = lockIdx;
    } else {
      const userStriker =
        this.players.find((p) => p.team === this.userSide && p.data.isCustomPlayer) ??
        this.players.find((p) => p.team === this.userSide && p.slotIndex === 10);
      if (userStriker) {
        this.activeUserIndex = this.players.indexOf(userStriker);
      }
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.shieldingActive = false;
    this.chargingShot = false;
    this.shotPower = 0;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.inputSuspended) return;
    const code = e.code;
    if (
      code === this.controlBindings.shoot ||
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
    ) {
      e.preventDefault();
    }

    const isPassKey =
      code === this.controlBindings.pass ||
      ((code === 'KeyE' || code === 'KeyZ') && this.isFallbackFree(code, 'pass'));
    const isThroughKey =
      code === this.controlBindings.through ||
      ((code === 'KeyQ' || code === 'KeyX') && this.isFallbackFree(code, 'through'));
    const isShootKey =
      code === this.controlBindings.shoot ||
      ((code === 'KeyK' || code === 'KeyC') && this.isFallbackFree(code, 'shoot'));
    const shieldBind = this.controlBindings.shield ?? 'KeyV';
    const isShieldKey =
      code === shieldBind || (code === 'KeyV' && this.isFallbackFree(code, 'shield'));
    const trapBind = this.controlBindings.trap ?? 'KeyF';
    const isTrapKey =
      code === trapBind || (code === 'KeyF' && this.isFallbackFree(code, 'trap'));
    const duelBind = this.controlBindings.bodyDuel ?? 'KeyB';
    const isDuelKey =
      code === duelBind || (code === 'KeyB' && this.isFallbackFree(code, 'bodyDuel'));
    const skillBind = this.controlBindings.skill ?? 'KeyR';
    const isSkillKey =
      code === skillBind || (code === 'KeyR' && this.isFallbackFree(code, 'skill'));

    if (!this.heldKeys.has(code)) {
      // Edge-triggered actions
      if (code === 'Digit1') this.setCameraPreset('tv');
      if (code === 'Digit2') this.setCameraPreset('dynamic');
      if (code === 'Digit3') this.setCameraPreset('tactical');
      if (code === 'Digit4') this.setCameraPreset('behind');
      if (code === 'Digit5') this.setCameraPreset('hypermotion');
      if (code === 'KeyT') this.cycleHomeMentality();

      if (this.phase === 'playing' || this.phase === 'kickoff') {
        if (isPassKey) {
          this.triggerPassOrSwitch();
        } else if (isThroughKey) {
          this.triggerThroughBall();
        } else if (isShootKey) {
          this.startChargingShot();
        } else if (isShieldKey) {
          this.setShielding(true);
        } else if (isTrapKey) {
          this.triggerBallTrap();
        } else if (isDuelKey) {
          this.triggerBodyDuel();
        } else if (isSkillKey) {
          this.triggerSkillMove();
        }
      }
    }

    this.heldKeys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.heldKeys.delete(code);

    const isShootKey =
      code === this.controlBindings.shoot ||
      ((code === 'KeyK' || code === 'KeyC') && this.isFallbackFree(code, 'shoot'));
    if (isShootKey && this.chargingShot) {
      this.releaseShotCharge();
    }

    const shieldBind = this.controlBindings.shield ?? 'KeyV';
    const isShieldKey =
      code === shieldBind || (code === 'KeyV' && this.isFallbackFree(code, 'shield'));
    if (isShieldKey) {
      this.setShielding(false);
    }
  };

  public switchActivePlayer() {
    if (this.remoteMode || (this.phase !== 'playing' && this.phase !== 'kickoff')) return;
    this.switchToNearestHomePlayer();
    this.emitHud();
  }

  private switchToNearestHomePlayer() {
    let bestIdx = this.activeUserIndex;
    let bestDist = Infinity;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.team !== this.userSide || p.role === 'gk') continue;
      const d = p.pos.distanceTo(this.ballPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.activeUserIndex = bestIdx;
  }

  private spawnTurfSpray(x: number, z: number, backDirX: number, backDirZ: number, count: number, spread = 2.4) {
    for (let i = 0; i < count; i++) {
      const p = this.turfSprayPool[this.turfCursor];
      this.turfCursor = (this.turfCursor + 1) % this.turfSprayPool.length;
      const life = 0.34 + Math.random() * 0.28;
      p.life = life;
      p.maxLife = life;
      p.pos.set(x + (Math.random() - 0.5) * 0.32, 0.05 + Math.random() * 0.08, z + (Math.random() - 0.5) * 0.32);
      const speedMul = 1.6 + Math.random() * spread;
      p.vel.set(
        backDirX * speedMul + (Math.random() - 0.5) * 2.2,
        1.4 + Math.random() * 2.5,
        backDirZ * speedMul + (Math.random() - 0.5) * 2.2
      );
      p.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    }
  }

  private attemptTackle(player: SimPlayer) {
    if (player.tackleCooldown > 0) return;
    if (!this.simulationMode && player === this.players[this.activeUserIndex]) {
      this.emitTutorialAction('tackle');
    }
    player.tackleCooldown = 0.65;
    player.tackleAnimTimer = 0.42;
    _v1.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    player.vel.addScaledVector(_v1, 7.8);
    this.spawnTurfSpray(player.pos.x, player.pos.z, -_v1.x, -_v1.z, 16, 3.4);
    this.stampTurfScar(player.pos.x, player.pos.z, player.facing, 1.45);

    const defFactor = (player.data.defending ?? player.data.rating ?? 72) / 100;
    if (player.pos.distanceTo(this.ballPos) < 2.25) {
      this.ballVel.copy(_v1).multiplyScalar(11.5);
      this.ballVel.y = 1.4;
      this.kickLockTimer = 0.22;
      this.lastTouchTeam = player.team;
      this.lastTouchPlayer = player;
      this.lastAssistPlayer = null;
      audioSynth.playKick(0.5);

      const pStat = this.playerStatsMap[player.id];
      if (pStat) {
        pStat.tackles++;
        pStat.rating = Math.min(10, Number((pStat.rating + 0.25).toFixed(1)));
      }
      if (player.team === 'home') this.stats.homeTackles = (this.stats.homeTackles ?? 0) + 1;
      else this.stats.awayTackles = (this.stats.awayTackles ?? 0) + 1;

      if (Math.random() < 0.35) {
        this.pushCommentary('tackle', player.team, { playerName: player.data.name });
      }
    } else {
      // Check if aggressive mistimed tackle hits an opposing player -> Foul / Card
      const oppNearby = this.players.find(
        (opp) => opp.team !== player.team && opp.pos.distanceTo(player.pos) < 1.55
      );
      // #502: VAR Handball Penalty check when foul occurs inside defending team's box
      const foulTeam: 'home' | 'away' = player.team;
      const ownGoalX = foulTeam === 'home' ? -PITCH_HALF_X : PITCH_HALF_X;
      const inOwnPenaltyBox = Math.abs(player.pos.x - ownGoalX) < 16.5 && Math.abs(player.pos.z) < 18;
      const curMin = this.getCurrentMatchMinute();
      const penChance = curMin >= 82 ? 0.34 : 0.14;
      if (oppNearby && inOwnPenaltyBox && !this.remoteMode && this.varCooldown <= 0 && Math.random() < penChance) {
        const attackTeam: 'home' | 'away' = foulTeam === 'home' ? 'away' : 'home';
        const spotX = attackTeam === 'home' ? PITCH_HALF_X - 11 : -PITCH_HALF_X + 11;
        this.varReview = {
          active: true,
          title: 'VAR · PÊNALTI CHECADO',
          detail: `Toque de mão / carga na área sobre ${oppNearby.data.name} confirmado na cabine!`,
          outcome: 'penalti',
        };
        this.varTimer = 3.2;
        this.varCooldown = 18;
        if (foulTeam === 'home') {
          this.coachEmotionHome = 'angry';
          this.coachEmotionTimerHome = 4.2;
        } else {
          this.coachEmotionAway = 'angry';
          this.coachEmotionTimerAway = 4.2;
        }
        this.inMatchAlert = `PÊNALTI PARA O ${
          (attackTeam === 'home' ? this.config.homeClub : this.config.awayClub).shortName
        }!`;
        this.inMatchAlertTimer = 3.5;

        const taker =
          this.players
            .filter((p) => p.team === attackTeam && p.role !== 'gk')
            .sort((a, b) => b.data.shooting - a.data.shooting)[0] ?? oppNearby;
        this.ballPos.set(spotX, BALL_RADIUS + 0.05, 0);
        taker.pos.set(spotX - (attackTeam === 'home' ? 1.4 : -1.4), 0, 0);
        this.performShot(taker, 0.84, true);
        audioSynth.playWhistle('short');
        this.pushCommentary('foul', foulTeam, { playerName: `${player.data.name} (Pênalti na área!)` });
        this.emitHud();
        return;
      }

      const refMult =
        this.refereeStrictness === 'strict' ? 1.35 : this.refereeStrictness === 'lenient' ? 0.65 : 1.0;
      const foulProb = (0.38 - defFactor * 0.22) * refMult;
      if (oppNearby && Math.random() < foulProb) {
        if (player.team === 'home') this.stats.homeFouls = (this.stats.homeFouls ?? 0) + 1;
        else this.stats.awayFouls = (this.stats.awayFouls ?? 0) + 1;

        // Coach of fouled player protests on the sideline
        if (oppNearby.team === 'home') {
          this.coachEmotionHome = 'angry';
          this.coachEmotionTimerHome = 3.2;
        } else {
          this.coachEmotionAway = 'angry';
          this.coachEmotionTimerAway = 3.2;
        }

        const pStat = this.playerStatsMap[player.id];
        const isPendurado = (player.data.yellowAccumulated ?? 0) >= 2;
        if (Math.random() < 0.36 * refMult && pStat) {
          if (pStat.yellowCards >= 1) {
            pStat.redCards++;
            pStat.rating = Math.max(4.0, Number((pStat.rating - 1.2).toFixed(1)));
            this.pushCommentary('red_card', player.team, { playerName: player.data.name, secondYellow: true });
          } else {
            pStat.yellowCards++;
            pStat.rating = Math.max(4.5, Number((pStat.rating - 0.5).toFixed(1)));
            this.pushCommentary('yellow_card', player.team, {
              playerName: isPendurado
                ? `${player.data.name} (falta tática · estava pendurado e desfalca a próxima!)`
                : player.data.name,
            });
            if (isPendurado) {
              this.inMatchAlert = `${player.data.name} levou amarelo e está suspenso da próxima!`;
              this.inMatchAlertTimer = 3.5;
            }
          }
          audioSynth.playCardWhistle();
          if (this.half === 1) this.addedTimeFirstHalf = Math.min(6, this.addedTimeFirstHalf + 1);
          else this.addedTimeSecondHalf = Math.min(7, this.addedTimeSecondHalf + 1);
        } else {
          audioSynth.playWhistle('short');
          this.pushCommentary('foul', player.team, { playerName: player.data.name });
        }
      }
    }
  }

  private performPass(passer: SimPlayer, isThroughBall: boolean, forcedTarget?: SimPlayer) {
    const team = passer.team;
    const attackDir = team === 'home' ? 1 : -1;
    const isUser = !this.simulationMode && passer === this.players[this.activeUserIndex];
    let aimX = Math.sin(passer.facing);
    let aimZ = Math.cos(passer.facing);
    if (isUser) {
      const { ix, iz } = this.getUserInputVector();
      const len = Math.hypot(ix, iz);
      if (len > 0.15) {
        aimX = ix / len;
        aimZ = iz / len;
      }
    }
    const inputVec = _v1.set(aimX, 0, aimZ);

    let bestTarget: SimPlayer | null = forcedTarget ?? null;
    let bestScore = -Infinity;

    if (!bestTarget) {
      const lockedIdx = this.getLockedUserIndex();
      const lockedMate = lockedIdx !== -1 ? this.players[lockedIdx] : null;
      for (const mate of this.players) {
        if (mate.team !== team || mate === passer) continue;
        _v2.subVectors(mate.pos, passer.pos);
        const dist = _v2.length();
        if (dist < 1.8 || dist > 75) continue;
        _v2.normalize();

        const alignment = inputVec.dot(_v2);
        const forwardBonus = (mate.pos.x - passer.pos.x) * attackDir * (isThroughBall ? 0.055 : 0.015);
        const distPenalty = Math.abs(dist - (isThroughBall ? 18 : 11)) * 0.018;
        const lockBonus = !isUser && lockedMate === mate ? 1.55 : 0;
        const score = alignment * (isUser ? 3.2 : 2.4) + forwardBonus - distPenalty + lockBonus;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = mate;
        }
      }
    }

    if (!bestTarget) return;
    // #501: Rainy wet-turf short-pass turnover under high pressing
    const oppTactics = team === 'home' ? this.awayTactics : this.homeTactics;
    const nearestOpp = this.players
      .filter((opp) => opp.team !== team && opp.role !== 'gk')
      .sort((a, b) => a.pos.distanceTo(passer.pos) - b.pos.distanceTo(passer.pos))[0];
    if (
      this.weather === 'rain' &&
      !isThroughBall &&
      nearestOpp &&
      nearestOpp.pos.distanceTo(passer.pos) < 6.5 &&
      (oppTactics.pressing >= 65 || oppTactics.mentality === 'high_press') &&
      Math.random() < 0.17
    ) {
      _v2.subVectors(nearestOpp.pos, this.ballPos).setY(0).normalize();
      this.ballVel.set(_v2.x * 11.5, 0.7, _v2.z * 11.5);
      passer.kickAnimDuration = 0.34;
      passer.kickAnimTimer = 0.34;
      this.kickLockTimer = 0.25;
      this.lastTouchTeam = nearestOpp.team;
      this.lastTouchPlayer = nearestOpp;
      this.inMatchAlert = `Chuva + Pressão! ${passer.data.name} escorrega na saída curta!`;
      this.inMatchAlertTimer = 3.2;
      this.pushCommentary('tackle', nearestOpp.team, {
        playerName: `${nearestOpp.data.name} (interceptou saída na chuva!)`,
      });
      return;
    }

    const leadX = isThroughBall ? attackDir * 5.6 : 0;
    const targetX = THREE.MathUtils.clamp(bestTarget.pos.x + leadX, -PITCH_HALF_X + 2, PITCH_HALF_X - 2);
    const targetZ = bestTarget.pos.z;

    _v2.set(targetX - this.ballPos.x, 0, targetZ - this.ballPos.z);
    const dist = _v2.length();
    if (dist > 0.001) _v2.normalize();

    const passStat = (passer.data.passing ?? 74) / 100;
    const speed = THREE.MathUtils.clamp(12 + dist * 0.44, 13, 27) * (0.94 + passStat * 0.14);
    this.ballVel.set(_v2.x * speed, isThroughBall ? 4.4 : 1.15, _v2.z * speed);
    this.ballSpin.set(0, (Math.random() - 0.5) * 2.5, 0);

    passer.kickAnimDuration = 0.34;
    passer.kickAnimTimer = 0.34;
    passer.facing = Math.atan2(_v2.x, _v2.z);
    this.kickLockTimer = 0.22;
    this.lastTouchTeam = team;
    this.lastTouchPlayer = passer;
    this.lastPassIntendedTarget = bestTarget;

    const pStat = this.playerStatsMap[passer.id];
    if (pStat) pStat.passesAttempted++;

    if (team === 'home') this.stats.homePasses++;
    else this.stats.awayPasses++;

    audioSynth.playKick(isThroughBall ? 0.72 : 0.48);
    if (isUser) {
      this.emitTutorialAction(isThroughBall ? 'through' : 'pass');
    }

    if (Math.random() < 0.18) {
      this.pushCommentary('pass', team, { playerName: passer.data.name });
    }

    // Automatically switch control to receiving teammate (skipped when Player Lock mode is active)
    if (!this.lockedPlayerId && team === this.userSide && bestTarget.role !== 'gk') {
      this.activeUserIndex = this.players.indexOf(bestTarget);
    }
  }

  private performShot(shooter: SimPlayer, power: number, isFinesse = false) {
    const team = shooter.team;
    const goalX = team === 'home' ? PITCH_HALF_X : -PITCH_HALF_X;
    const isUser = !this.simulationMode && shooter === this.players[this.activeUserIndex];

    const shootAcc = (shooter.data.shooting ?? 74) / 100;
    const sStyle = isFinesse ? 'colocado' : (shooter.data.shootingStyle ?? 'colocado');
    const fcTrait = shooter.data.fcPlayStyle;

    let aimOffsetZ = THREE.MathUtils.clamp(Math.cos(shooter.facing) * 3.1, -3.5, 3.5);
    if (isUser) {
      const { iz } = this.getUserInputVector();
      if (Math.abs(iz) > 0.15) {
        aimOffsetZ = THREE.MathUtils.clamp(iz * 3.6, -3.7, 3.7);
      }
    }

    const accuracyTraitBoost = isFinesse || sStyle === 'colocado' || fcTrait === 'finesse_shot' ? 0.65 : 1.0;
    const pressuredClose = this.players.some(
      (opp) => opp.team !== team && opp.role !== 'gk' && opp.pos.distanceTo(shooter.pos) < 2.2
    );
    const humanPressureSpread = (shooter.offBalanceTimer > 0 ? 1.45 : 0) + (pressuredClose ? 0.8 : 0);
    const spread = ((1 - shootAcc) * (isUser ? 1.2 : 1.95) + humanPressureSpread) * accuracyTraitBoost;
    const targetZ = aimOffsetZ + (Math.random() - 0.5) * spread;

    _v1.set(goalX - this.ballPos.x, 0, targetZ - this.ballPos.z).normalize();
    const powerMult =
      (sStyle === 'bomba' || fcTrait === 'power_shot' ? 1.12 : 1.0) *
      (shooter.offBalanceTimer > 0 ? 0.91 : 1.0);
    const speed = (21 + power * 18) * (0.93 + shootAcc * 0.16) * powerMult;
    const loft =
      sStyle === 'cavadinha' || fcTrait === 'chip_shot'
        ? 4.6 + power * 4.2
        : 2.2 + power * 4.6;
    const curveMult =
      sStyle === 'trivela' || fcTrait === 'trivela'
        ? 2.8
        : sStyle === 'colocado' || fcTrait === 'finesse_shot'
        ? 2.2
        : 1.4;

    this.ballVel.set(_v1.x * speed, loft, _v1.z * speed);
    this.ballSpin.set(0, -aimOffsetZ * curveMult, 0);

    shooter.kickAnimDuration = 0.4;
    shooter.kickAnimTimer = 0.4;
    shooter.facing = Math.atan2(_v1.x, _v1.z);
    this.kickLockTimer = 0.25;
    this.lastTouchTeam = team;
    this.lastTouchPlayer = shooter;
    this.spawnTurfSpray(shooter.pos.x, shooter.pos.z, -_v1.x, -_v1.z, 9, 2.8);
    if (isUser) {
      this.emitTutorialAction(isFinesse ? 'finesse' : 'shoot');
    }

    const pStat = this.playerStatsMap[shooter.id];
    if (pStat) pStat.shots++;

    const onTarget = Math.abs(targetZ) < GOAL_HALF_WIDTH + 0.6;
    if (team === 'home') {
      this.stats.homeShots++;
      if (onTarget) this.stats.homeShotsOnTarget++;
    } else {
      this.stats.awayShots++;
      if (onTarget) this.stats.awayShotsOnTarget++;
    }

    const shotId = `shot-${Date.now()}-${this.shotEvents.length}`;
    const nx = THREE.MathUtils.clamp((this.ballPos.x + PITCH_HALF_X) / (PITCH_HALF_X * 2), 0, 1);
    const nz = THREE.MathUtils.clamp((this.ballPos.z + PITCH_HALF_Z) / (PITCH_HALF_Z * 2), 0, 1);
    this.shotEvents.push({
      id: shotId,
      team,
      playerId: shooter.id,
      playerName: shooter.data.name,
      minute: this.getCurrentMatchMinute(),
      nx,
      nz,
      targetYNorm: Number((targetZ / GOAL_HALF_WIDTH).toFixed(2)),
      onTarget,
      isGoal: false,
      power: Number(power.toFixed(2)),
    });
    this.lastShotId = shotId;
    this.lastShotTime = this.clock.elapsedTime;

    const shotDistanceMeters = Math.hypot(goalX - this.ballPos.x, targetZ - this.ballPos.z);
    const styleLabel =
      sStyle === 'trivela' || fcTrait === 'trivela'
        ? 'Trivela'
        : isFinesse || sStyle === 'colocado' || fcTrait === 'finesse_shot'
        ? 'Colocado'
        : sStyle === 'bomba' || fcTrait === 'power_shot'
        ? 'Bomba'
        : sStyle === 'cavadinha' || fcTrait === 'chip_shot'
        ? 'Cavadinha'
        : 'Chute Direto';
    this.hyperMotionShot = {
      speedKmh: Math.round(speed * 3.25),
      styleLabel,
      distanceMeters: Math.max(4, Math.round(shotDistanceMeters)),
      spinRpm: Math.round(Math.abs(this.ballSpin.y) * 145),
      isGoal: false,
      playerName: shooter.data.name,
    };
    this.hyperMotionShotTimer = 3.6;

    this.pushCommentary(onTarget ? 'shot_on_target' : 'shot_wide', team, {
      playerName: shooter.data.name,
      shotPower: power,
      shotDistanceMeters,
    });
    this.cameraShake = 0.14 * power;
    audioSynth.playKick(Math.min(1, 0.72 + power * 0.28));
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const clampedDt = Math.min(rawDt, 0.05);
      // HyperMotion Goal Impact Slow-Mo for first 0.85s after ball hits net
      const isSlowMoGoal = this.phase === 'goal' && this.goalCelebrateTimer > 1.75;
      const dt = isSlowMoGoal ? clampedDt * 0.42 : clampedDt;

      if (!this.paused) {
        const substeps =
          this.simulationMode && !this.remoteMode && (this.phase === 'playing' || this.phase === 'goal' || this.phase === 'kickoff')
            ? this.simSpeed
            : 1;
        for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
          this.stepSimulation(dt);
          if (this.paused || this.phase === 'halftime' || this.phase === 'fulltime') break;
        }
      }
      this.updateVisualsAndCamera(dt);
      if (this.hyperRealQuality && !this.isSoftwareGl && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public applyRemoteFrame(frame: AuthoritativeMatchFrame) {
    const prevGoals = this.stats.homeGoals + this.stats.awayGoals;
    const newGoals = frame.homeGoals + frame.awayGoals;
    if (newGoals > prevGoals) {
      this.crowdJumpBoost = 1.0;
      this.cameraShake = 0.25;
      audioSynth.playWhistle('short');
      audioSynth.playGoalRoar();
      const side = frame.lastScorerSide === 'away' ? 'away' : 'home';
      this.pushCommentary('goal', side, { playerName: frame.lastScorerName || undefined });
      this.scheduleGoalChant(side);
    } else if (frame.phase === 'playing' && this.phase === 'kickoff') {
      audioSynth.playWhistle('kickoff');
    } else if (frame.phase === 'halftime' || frame.phase === 'fulltime') {
      if (this.phase !== frame.phase) audioSynth.playWhistle('fulltime');
    }

    this.phase = frame.phase;
    this.half = frame.half;
    this.remoteClockMins = frame.clockMinutes;
    this.remoteClockSecs = frame.clockSeconds;
    this.lastScorerName = frame.lastScorerName;
    this.lastScorerClubId =
      frame.lastScorerSide === 'home'
        ? this.config.homeClub.id
        : frame.lastScorerSide === 'away'
        ? this.config.awayClub.id
        : '';
    this.stats = { ...frame.stats };
    this.activeUserIndex = this.remoteMode?.side === 'away' ? frame.awayActiveIdx : frame.homeActiveIdx;

    this.remoteTargetBall.set(frame.ball.x, frame.ball.y, frame.ball.z);
    this.ballVel.set(frame.ball.vx, frame.ball.vy, frame.ball.vz);
    this.remoteTargets = frame.players;

    this.emitHud();
  }

  private stepSimulation(dt: number) {
    if (this.remoteMode) {
      // Charge shot power locally for responsive gauge
      if (this.chargingShot) {
        this.shotPower = Math.min(1, this.shotPower + dt * 1.45);
      }

      // Send local input to authoritative WebSocket server at 20Hz
      this.remoteSendAccum += dt;
      if (
        this.remoteSendAccum >= 0.05 ||
        this.pendingRemotePass ||
        this.pendingRemoteThrough ||
        this.pendingRemoteTackle ||
        this.pendingRemoteShot > 0
      ) {
        this.remoteSendAccum = 0;
        const { ix, iz, sprint } = this.getUserInputVector();

        this.remoteMode.sendInput({
          moveX: ix,
          moveZ: iz,
          sprint,
          passPressed: this.pendingRemotePass,
          throughPressed: this.pendingRemoteThrough,
          tacklePressed: this.pendingRemoteTackle,
          shootPower: this.pendingRemoteShot > 0 ? this.pendingRemoteShot : undefined,
        });
        this.pendingRemotePass = false;
        this.pendingRemoteThrough = false;
        this.pendingRemoteTackle = false;
        this.pendingRemoteShot = 0;
      }

      // Smoothly interpolate ball and 22 players from server authoritative snapshot
      this.ballPos.x = THREE.MathUtils.damp(this.ballPos.x, this.remoteTargetBall.x, 18, dt);
      this.ballPos.y = THREE.MathUtils.damp(this.ballPos.y, this.remoteTargetBall.y, 18, dt);
      this.ballPos.z = THREE.MathUtils.damp(this.ballPos.z, this.remoteTargetBall.z, 18, dt);

      for (let i = 0; i < this.players.length && i < this.remoteTargets.length; i++) {
        const p = this.players[i];
        const t = this.remoteTargets[i];
        p.pos.x = THREE.MathUtils.damp(p.pos.x, t.x, 16, dt);
        p.pos.z = THREE.MathUtils.damp(p.pos.z, t.z, 16, dt);
        p.vel.set(t.vx, 0, t.vz);
        p.facing = t.facing;
      }
      return;
    }

    if (this.chantBannerTimer > 0) {
      this.chantBannerTimer = Math.max(0, this.chantBannerTimer - dt);
      if (this.chantBannerTimer === 0) {
        this.activeChantTitle = '';
        this.activeChantSituation = 'geral';
      }
    }

    if (this.kickLockTimer > 0) this.kickLockTimer = Math.max(0, this.kickLockTimer - dt);
    if (this.varCooldown > 0) this.varCooldown = Math.max(0, this.varCooldown - dt);
    if (this.coachEmotionTimerHome > 0) {
      this.coachEmotionTimerHome = Math.max(0, this.coachEmotionTimerHome - dt);
      if (this.coachEmotionTimerHome === 0) this.coachEmotionHome = 'idle';
    }
    if (this.coachEmotionTimerAway > 0) {
      this.coachEmotionTimerAway = Math.max(0, this.coachEmotionTimerAway - dt);
      if (this.coachEmotionTimerAway === 0) this.coachEmotionAway = 'idle';
    }
    if (this.skillBurstTimer > 0) {
      this.skillBurstTimer = Math.max(0, this.skillBurstTimer - dt);
      if (this.skillBurstTimer === 0) this.skillBurstPlayerId = null;
    }
    if (this.inMatchAlertTimer > 0) {
      this.inMatchAlertTimer = Math.max(0, this.inMatchAlertTimer - dt);
      if (this.inMatchAlertTimer === 0) {
        this.inMatchAlert = null;
        this.emitHud();
      }
    }
    if (this.varTimer > 0) {
      this.varTimer = Math.max(0, this.varTimer - dt);
      if (this.varTimer === 0 && this.varReview) {
        this.varReview = null;
        this.emitHud();
      }
    }
    this.stats.addedTimeFirstHalf = this.addedTimeFirstHalf;
    this.stats.addedTimeSecondHalf = this.addedTimeSecondHalf;

    if (this.phase === 'intro') {
      if (!this.introHold) {
        this.introTimer -= dt;
      }
      this.introHudAccum += dt;
      if (this.introHudAccum >= 0.4) {
        this.introHudAccum = 0;
        this.emitHud();
      }
      if (this.introTimer <= 0) {
        this.phase = 'kickoff';
        this.kickoffTimer = 1.0;
        this.spawnPyroSmoke('home', 22);
        this.spawnPyroSmoke('away', 22);
        audioSynth.playWhistle('kickoff');
        this.pushCommentary('kickoff', 'home');
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'kickoff') {
      this.kickoffTimer -= dt;
      if (this.kickoffTimer <= 0) {
        this.phase = 'playing';
      }
      return;
    }

    if (this.phase === 'goal') {
      this.goalCelebrateTimer -= dt;
      this.stepBallPhysics(dt);
      if (this.goalCelebrateTimer <= 0) {
        const concededBy = this.lastTouchTeam === 'home' ? 'away' : 'home';
        this.resetPositionsForKickoff(concededBy);
        this.phase = 'kickoff';
        this.kickoffTimer = 0.9;
        audioSynth.playWhistle('short');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Periodic live stadium torcida organizada ambient chant
    const mixer = audioSynth.getMixerSettings();
    if (mixer.anthemsEnabled && mixer.autoChantsInMatch && mixer.anthemVolume > 0.01) {
      this.autoChantCooldown -= dt;
      if (this.autoChantCooldown <= 0 && !audioSynth.isChanting()) {
        this.autoChantCooldown = 26 + Math.random() * 14;
        this.triggerTorcidaChant(Math.random() < 0.72 ? 'home' : 'away');
      }
    }

    // Dynamic crowd pressure modulation & sustained final-third siege chant
    if (this.pressureChantCooldown > 0) {
      this.pressureChantCooldown = Math.max(0, this.pressureChantCooldown - dt);
    }
    const inFinalThird = Math.abs(this.ballPos.x) > PITCH_HALF_X * 0.56;
    const scoreGap = Math.abs(this.stats.homeGoals - this.stats.awayGoals);
    const matchMinute = this.getCurrentMatchMinute();
    const isCloseGame = scoreGap <= 1;
    const isLateDrama = matchMinute >= 72 && isCloseGame;
    const targetPressure = Math.min(
      1,
      (inFinalThird ? 0.55 : 0.08) +
        (isLateDrama ? 0.35 : 0) +
        (inFinalThird && isCloseGame ? 0.2 : 0)
    );
    this.pressureLevel += (targetPressure - this.pressureLevel) * Math.min(1, dt * 1.8);
    this.pressureAudioAccum += dt;
    if (this.pressureAudioAccum >= 0.25) {
      this.pressureAudioAccum = 0;
      audioSynth.setCrowdPressureLevel(this.pressureLevel);
    }
    if (inFinalThird && this.lastTouchTeam) {
      const attackingSide: 'home' | 'away' = this.ballPos.x > 0 ? 'home' : 'away';
      this.pressureSiegeTimer += dt;
      if (this.pressureSiegeTimer >= (matchMinute >= 78 && isCloseGame ? 3.2 : 4.5)) {
        this.pressureSiegeTimer = 0;
        void this.triggerPressureChant(
          attackingSide,
          matchMinute >= 78 && isCloseGame ? 'late_push' : 'siege'
        );
      }
    } else {
      this.pressureSiegeTimer = Math.max(0, this.pressureSiegeTimer - dt * 1.4);
    }

    // Track maximum deficit for comeback detection (#507)
    const userGoalsNow = this.userSide === 'home' ? this.stats.homeGoals : this.stats.awayGoals;
    const oppGoalsNow = this.userSide === 'home' ? this.stats.awayGoals : this.stats.homeGoals;
    const curDeficit = Math.max(0, oppGoalsNow - userGoalsNow);
    if (curDeficit > this.maxUserDeficit) {
      this.maxUserDeficit = curDeficit;
      this.stats.maxUserDeficit = curDeficit;
    }

    // Advance match clock (regular or extra time 90'->120')
    this.elapsedHalfSeconds += dt;
    const activePeriodLen = this.extraTime
      ? Math.max(10, this.config.halfDurationSeconds * 0.45)
      : this.config.halfDurationSeconds;
    if (this.elapsedHalfSeconds >= activePeriodLen) {
      if (this.half === 1 && !this.extraTime) {
        this.phase = 'halftime';
        audioSynth.playWhistle('fulltime');
        this.pushCommentary('halftime', 'home');
      } else {
        this.phase = 'fulltime';
        audioSynth.playWhistle('fulltime');
        this.pushCommentary('fulltime', 'home');
        if (this.config.isKnockout && this.stats.homeGoals !== this.stats.awayGoals) {
          this.triggerTrophyLiftCeremony(this.stats.homeGoals > this.stats.awayGoals ? 'home' : 'away');
        }
      }
      this.emitHud();
      return;
    }

    // #505: Fatigued fullback/outfield muscle strain late in the match
    const curMatchMin = this.getCurrentMatchMinute();
    if (!this.fatigueInjuryTriggered && curMatchMin >= 76 && this.phase === 'playing') {
      const tiredCandidates = this.players.filter(
        (pl) => pl.team === this.userSide && pl.role !== 'gk' && pl.stamina <= 58
      );
      const priorityFullback = tiredCandidates.find(
        (pl) => pl.data.position === 'LD' || pl.data.position === 'LE' || pl.role === 'def'
      ) ?? tiredCandidates[0];
      if (priorityFullback && Math.random() < 0.08) {
        this.fatigueInjuryTriggered = true;
        const pStat = this.playerStatsMap[priorityFullback.id];
        if (pStat) {
          pStat.injuredInMatch = true;
          pStat.injuryType = 'Estiramento muscular';
        }
        priorityFullback.stamina = Math.max(25, priorityFullback.stamina - 16);
        const subsUsed = this.userSide === 'home' ? this.subsUsedHome : this.subsUsedAway;
        const sacText =
          subsUsed >= 5
            ? `${priorityFullback.data.name} sentiu estiramento muscular, mas sem trocas segue no sacrifício!`
            : `Alerta DM: ${priorityFullback.data.name} sentiu estiramento — considere substituir!`;
        this.inMatchAlert = sacText;
        this.inMatchAlertTimer = 5.0;
        this.pushCommentary('foul', this.userSide, { playerName: sacText });
        this.emitHud();
      }
    }

    // Charge shot power if held
    if (this.chargingShot) {
      this.shotPower = Math.min(1, this.shotPower + dt * 1.45);
    }

    this.stepBallPhysics(dt);
    this.stepPlayers(dt);

    // Evaluate automated / planned tactical substitutions periodically
    this.autoSubCheckAccum += dt;
    if (this.autoSubCheckAccum >= 2.0) {
      this.autoSubCheckAccum = 0;
      this.evaluateAutoSubstitutions();
    }

    // Sample player positions for movement heatmap every 0.45s
    this.heatmapSampleAccum += dt;
    if (this.heatmapSampleAccum >= 0.45) {
      this.heatmapSampleAccum = 0;
      this.sampleHeatmapPositions();
    }

    // Possession & HUD telemetry update
    if (this.lastTouchTeam === 'home') this.possessionSamplesHome++;
    this.possessionSamplesTotal++;
    const hp = Math.round((this.possessionSamplesHome / this.possessionSamplesTotal) * 100);
    this.stats.homePossession = hp;
    this.stats.awayPossession = 100 - hp;

    // Match-duration-paced tactical & game-state commentary update if quiet for 8+ match minutes
    const currentMatchMinute = this.getCurrentMatchMinute();
    if (currentMatchMinute >= 6 && currentMatchMinute - this.lastCommentaryMatchMinute >= 8) {
      const leadTeam: 'home' | 'away' = this.stats.homePossession >= 50 ? 'home' : 'away';
      this.pushCommentary('momentum', leadTeam);
      this.emitHud();
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private sampleHeatmapPositions() {
    const cols = this.heatmapCols;
    const rows = this.heatmapRows;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const nx = THREE.MathUtils.clamp((p.pos.x + PITCH_HALF_X) / (PITCH_HALF_X * 2), 0, 0.9999);
      const nz = THREE.MathUtils.clamp((p.pos.z + PITCH_HALF_Z) / (PITCH_HALF_Z * 2), 0, 0.9999);
      const col = Math.floor(nx * cols);
      const row = Math.floor(nz * rows);
      const idx = row * cols + col;
      const weight = p === this.lastTouchPlayer ? 2.1 : p.role === 'gk' ? 0.55 : 1.0;

      if (p.team === 'home') {
        this.homeHeatmap[idx] += weight;
      } else {
        this.awayHeatmap[idx] += weight;
      }

      if (!this.playerHeatmaps[p.id]) {
        this.playerHeatmaps[p.id] = new Array(cols * rows).fill(0);
      }
      this.playerHeatmaps[p.id][idx] += weight;
    }
  }

  private evaluateAutoSubstitutions() {
    if (this.remoteMode || this.phase !== 'playing') return;
    const minute = this.getCurrentMatchMinute();

    const runTeamSubs = (team: 'home' | 'away') => {
      const subsUsed = team === 'home' ? this.subsUsedHome : this.subsUsedAway;
      const pool = team === 'home' ? this.homeBenchPool : this.awayBenchPool;
      if (subsUsed >= 5 || pool.length === 0) return;

      const tactics = team === 'home' ? this.homeTactics : this.awayTactics;
      const plan = tactics.substitutionPlan;
      const isUserManaged = team === this.userSide && Boolean(plan);

      const teamGoals = team === 'home' ? this.stats.homeGoals : this.stats.awayGoals;
      const oppGoals = team === 'home' ? this.stats.awayGoals : this.stats.homeGoals;
      const teamPlayers = this.players.filter((p) => p.team === team && p.role !== 'gk');
      if (teamPlayers.length === 0) return;

      if (isUserManaged && plan) {
        if (plan.strategy === 'manual_only') return;

        // 1. Check planned conditional substitutions first
        for (const rule of plan.plannedSubs) {
          if (this.executedPlannedSubIds.has(rule.id)) continue;
          if (minute < rule.minute) continue;

          const condOk =
            rule.condition === 'always' ||
            (rule.condition === 'losing' && teamGoals < oppGoals) ||
            (rule.condition === 'winning' && teamGoals > oppGoals) ||
            (rule.condition === 'tied' && teamGoals === oppGoals);
          if (!condOk) continue;

          const outPlayer = teamPlayers.find((p) => p.id === rule.outPlayerId || p.data.id === rule.outPlayerId);
          const inBench = pool.find((b) => b.id === rule.inPlayerId);
          if (outPlayer && inBench) {
            this.executedPlannedSubIds.add(rule.id);
            this.substitutePlayer(team, outPlayer.slotIndex, inBench);
            return;
          }
        }

        // 2. Automated stamina / yellow-card management
        if (minute < (plan.minSubMinute ?? 58)) return;

        let outCandidate: SimPlayer | null = null;
        if (plan.autoSubOnYellowOrKnock) {
          const carded = teamPlayers
            .filter((p) => (this.playerStatsMap[p.id]?.yellowCards ?? 0) >= 1)
            .sort((a, b) => a.stamina - b.stamina);
          if (carded.length > 0) outCandidate = carded[0];
        }

        if (!outCandidate) {
          const threshold = plan.fatigueThreshold ?? 62;
          const tired = teamPlayers
            .filter((p) => p.stamina <= threshold)
            .sort((a, b) => a.stamina - b.stamina);
          if (tired.length > 0) outCandidate = tired[0];
        }

        if (!outCandidate) return;

        const pickBenchFit = (outPos: string): SquadPlayer => {
          const scored = pool.map((b) => {
            let score = b.rating;
            if (b.position === 'GOL') score -= 25;
            if (b.position === outPos) score += 10;
            if (plan.strategy === 'aggressive_attack' && (b.position === 'ATA' || b.position === 'MEI')) score += 8;
            if (
              plan.strategy === 'protect_lead' &&
              (b.position === 'ZAG' || b.position === 'VOL' || b.position === 'LD' || b.position === 'LE')
            ) {
              score += 8;
            }
            return { b, score };
          });
          scored.sort((x, y) => y.score - x.score);
          return scored[0].b;
        };

        const incoming = pickBenchFit(outCandidate.data.position);
        this.substitutePlayer(team, outCandidate.slotIndex, incoming);
      } else {
        // AI / Quick opponent automatic substitutions (from 60' onward, max 3-4 subs)
        if (minute < 60 || subsUsed >= 4) return;
        const tired = teamPlayers
          .filter((p) => p.stamina <= 64)
          .sort((a, b) => a.stamina - b.stamina);
        if (tired.length === 0) return;

        const outCandidate = tired[0];
        const outfieldBench = pool.filter((b) => b.position !== 'GOL');
        const candidates = outfieldBench.length > 0 ? outfieldBench : pool;
        const bestMatch =
          candidates.find((b) => b.position === outCandidate.data.position) ??
          candidates.slice().sort((a, b) => b.rating - a.rating)[0];
        if (bestMatch) {
          this.substitutePlayer(team, outCandidate.slotIndex, bestMatch);
        }
      }
    };

    runTeamSubs('home');
    runTeamSubs('away');
  }

  private stepBallPhysics(dt: number) {
    // Magnus curl acceleration
    if (this.ballPos.y > BALL_RADIUS + 0.05) {
      this.ballVel.x += this.ballSpin.y * this.ballVel.z * 0.04 * dt;
      this.ballVel.z -= this.ballSpin.y * this.ballVel.x * 0.04 * dt;
    }

    // Gravity
    this.ballVel.y -= 19.6 * dt;

    // Air drag
    this.ballVel.multiplyScalar(Math.pow(0.92, dt));

    this.ballPos.addScaledVector(this.ballVel, dt);

    // Ground bounce & grass rolling friction
    if (this.ballPos.y < BALL_RADIUS) {
      this.ballPos.y = BALL_RADIUS;
      if (Math.abs(this.ballVel.y) > 1.2) {
        this.ballVel.y = -this.ballVel.y * 0.58;
      } else {
        this.ballVel.y = 0;
      }
      // Grass friction (wet turf increases glide speed on rain)
      const grassFriction = this.weather === 'rain' ? 0.62 : 0.46;
      this.ballVel.x *= Math.pow(grassFriction, dt);
      this.ballVel.z *= Math.pow(grassFriction, dt);
      this.ballSpin.multiplyScalar(Math.pow(0.25, dt));
    }

    // Goalpost & Crossbar Collisions
    const checkGoalFrame = (goalX: number) => {
      if (Math.abs(this.ballPos.x - goalX) < BALL_RADIUS + 0.14 && this.ballPos.y < GOAL_HEIGHT + BALL_RADIUS) {
        // Left/Right posts
        for (const pz of [-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH]) {
          const dz = this.ballPos.z - pz;
          const dx = this.ballPos.x - goalX;
          const d = Math.hypot(dx, dz);
          if (d < BALL_RADIUS + 0.1) {
            const nx = dx / (d || 1);
            const nz = dz / (d || 1);
            const dot = this.ballVel.x * nx + this.ballVel.z * nz;
            if (dot < 0) {
              this.ballVel.x -= 1.8 * dot * nx;
              this.ballVel.z -= 1.8 * dot * nz;
              audioSynth.playPostClang();
              this.pushCommentary('post', this.lastTouchTeam);
              this.cameraShake = 0.22;
              void this.triggerPressureChant(this.lastTouchTeam, 'post');
            }
          }
        }
        // Crossbar
        if (
          Math.abs(this.ballPos.z) <= GOAL_HALF_WIDTH &&
          Math.abs(this.ballPos.y - GOAL_HEIGHT) < BALL_RADIUS + 0.12
        ) {
          this.ballVel.y = -Math.abs(this.ballVel.y) * 0.72;
          this.ballVel.x = -this.ballVel.x * 0.72;
          audioSynth.playPostClang();
          this.pushCommentary('post', this.lastTouchTeam);
          this.cameraShake = 0.22;
          void this.triggerPressureChant(this.lastTouchTeam, 'post');
        }
      }
    };
    checkGoalFrame(-PITCH_HALF_X);
    checkGoalFrame(PITCH_HALF_X);

    // Goal Detection
    if (this.phase === 'playing' && this.ballPos.y < GOAL_HEIGHT && Math.abs(this.ballPos.z) < GOAL_HALF_WIDTH - 0.12) {
      if (this.ballPos.x > PITCH_HALF_X + BALL_RADIUS * 0.4) {
        this.onGoalScored('home');
        return;
      }
      if (this.ballPos.x < -PITCH_HALF_X - BALL_RADIUS * 0.4) {
        this.onGoalScored('away');
        return;
      }
    }

    // Net damping inside goal
    if (Math.abs(this.ballPos.x) > PITCH_HALF_X) {
      this.ballVel.multiplyScalar(0.88);
      if (this.ballPos.x > PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS) {
        this.ballPos.x = PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS;
        this.ballVel.x *= -0.2;
        this.netRippleAway = 1.0;
      }
      if (this.ballPos.x < -PITCH_HALF_X - GOAL_DEPTH + BALL_RADIUS) {
        this.ballPos.x = -PITCH_HALF_X - GOAL_DEPTH + BALL_RADIUS;
        this.ballVel.x *= -0.2;
        this.netRippleHome = 1.0;
      }
    }

    // Smooth boundary restarts (sidelines & goal lines outside posts)
    if (this.phase === 'playing') {
      if (Math.abs(this.ballPos.z) > PITCH_HALF_Z + 0.6) {
        // Throw-in bounce back neatly onto touchline toward team opposite last touch
        this.ballPos.z = Math.sign(this.ballPos.z) * (PITCH_HALF_Z - 0.6);
        this.ballVel.z = -Math.sign(this.ballPos.z) * 4.5;
        this.ballVel.x *= 0.4;
        audioSynth.playWhistle('short');
      }
      if (Math.abs(this.ballPos.x) > PITCH_HALF_X + 0.8 && Math.abs(this.ballPos.z) >= GOAL_HALF_WIDTH) {
        const side = Math.sign(this.ballPos.x);
        const defendingTeam: 'home' | 'away' = side > 0 ? 'away' : 'home';
        const attackingTeam: 'home' | 'away' = side > 0 ? 'home' : 'away';
        if (this.lastTouchTeam === defendingTeam) {
          // Corner kick! Place near corner flag and whip cross into the box
          if (attackingTeam === 'home') this.stats.homeCorners = (this.stats.homeCorners ?? 0) + 1;
          else this.stats.awayCorners = (this.stats.awayCorners ?? 0) + 1;
          const zCorner = Math.sign(this.ballPos.z || 1) * (PITCH_HALF_Z - 1.0);
          this.ballPos.set(side * (PITCH_HALF_X - 1.1), BALL_RADIUS + 0.25, zCorner);
          this.ballVel.set(-side * 7.8, 5.4, -Math.sign(zCorner) * (9.5 + Math.random() * 3.5));
          audioSynth.playWhistle('short');
          const cornerTaker =
            this.players.find((p) => p.team === attackingTeam && (p.role === 'mid' || p.role === 'att')) ??
            this.lastTouchPlayer;
          this.pushCommentary('corner', attackingTeam, { playerName: cornerTaker?.data.name });
          void this.triggerPressureChant(attackingTeam, 'corner');
        } else {
          // Goal kick restart cleanly
          this.ballPos.set(side * (PITCH_HALF_X - 5.5), BALL_RADIUS + 0.2, 0);
          this.ballVel.set(-side * 12, 3.2, (Math.random() - 0.5) * 6);
          audioSynth.playWhistle('short');
        }
      }
    }
  }

  private onGoalScored(scoringTeam: 'home' | 'away') {
    const scorer =
      this.lastTouchPlayer && this.lastTouchPlayer.team === scoringTeam
        ? this.lastTouchPlayer
        : this.players.find((p) => p.team === scoringTeam && p.slotIndex === 10)!;

    const currentMin = this.getCurrentMatchMinute();
    const shouldCheckVar =
      !this.remoteMode && this.varCooldown <= 0 && (currentMin >= 75 || Math.random() < 0.28);

    // 16% chance on VAR check that an offside disallows the goal before counting on the scoreboard
    if (shouldCheckVar && Math.random() < 0.16) {
      this.varReview = {
        active: true,
        title: 'VAR · GOL ANULADO',
        detail: `Impedimento milimétrico de ${scorer.data.name} confirmado na cabine!`,
        outcome: 'anulado',
      };
      this.varTimer = 3.0;
      this.varCooldown = 14;
      this.phase = 'playing';
      const restartX = scoringTeam === 'home' ? PITCH_HALF_X - 8.5 : -PITCH_HALF_X + 8.5;
      this.ballPos.set(restartX, BALL_RADIUS, 0);
      this.ballVel.set(scoringTeam === 'home' ? -9.5 : 9.5, 2.5, (Math.random() - 0.5) * 6);
      this.kickLockTimer = 0.45;
      if (this.half === 1) this.addedTimeFirstHalf = Math.min(6, this.addedTimeFirstHalf + 1);
      else this.addedTimeSecondHalf = Math.min(7, this.addedTimeSecondHalf + 1);
      this.stats.addedTimeFirstHalf = this.addedTimeFirstHalf;
      this.stats.addedTimeSecondHalf = this.addedTimeSecondHalf;
      if (scoringTeam === 'home') {
        this.coachEmotionHome = 'angry';
        this.coachEmotionTimerHome = 4.4;
      } else {
        this.coachEmotionAway = 'angry';
        this.coachEmotionTimerAway = 4.4;
      }
      audioSynth.playWhistle('short');
      this.pushCommentary('foul', scoringTeam, { playerName: scorer.data.name });
      this.emitHud();
      return;
    }

    this.phase = 'goal';
    this.lastGoalTeam = scoringTeam;
    this.goalCelebrateTimer = 2.6;
    this.crowdJumpBoost = 1.0;
    this.cameraShake = 0.28;

    const pickedCeleb = this.pickFcCelebration(scorer);
    this.activeGoalCelebrationStyle = pickedCeleb.style;
    this.lastCelebrationLabel = pickedCeleb.label;
    if (scoringTeam === this.userSide) {
      this.emitTutorialAction('goal');
      this.emitTutorialAction('celebrate');
    }
    this.spawnPyroSmoke(scoringTeam, 38);
    if (scoringTeam === 'home') {
      this.coachEmotionAway = 'angry';
      this.coachEmotionTimerAway = 3.2;
    } else {
      this.coachEmotionHome = 'angry';
      this.coachEmotionTimerHome = 3.2;
    }

    if (scoringTeam === 'home') {
      this.stats.homeGoals++;
      this.netRippleAway = 1.0;
    } else {
      this.stats.awayGoals++;
      this.netRippleHome = 1.0;
    }

    this.lastScorerName = scorer.data.name;
    this.lastScorerClubId = scoringTeam === 'home' ? this.config.homeClub.id : this.config.awayClub.id;
    this.lastTouchTeam = scoringTeam;

    const scorerStat = this.playerStatsMap[scorer.id];
    if (scorerStat) {
      scorerStat.goals++;
      const subBonus = scorerStat.subbedInMinute !== undefined ? 0.4 : 0;
      scorerStat.rating = Math.min(10, Number((scorerStat.rating + 1.0 + subBonus).toFixed(1)));
      if (scorerStat.subbedInMinute !== undefined) {
        this.inMatchAlert = `DO BANCO PRO GOL! ${scorer.data.name} entrou e marcou!`;
        this.inMatchAlertTimer = 4.2;
      }
    }
    const isDerbyOrKo =
      Boolean(this.config.isKnockout) ||
      (!this.config.homeClub.isWorldClub &&
        !this.config.awayClub.isWorldClub &&
        this.config.homeClub.state === this.config.awayClub.state);
    if (currentMin <= 6 && isDerbyOrKo) {
      this.crowdJumpBoost = 1.25;
      this.inMatchAlert = `GOL RELÂMPAGO! ${scorer.data.name} incendeia o clássico logo aos ${currentMin}'!`;
      this.inMatchAlertTimer = 4.2;
    }
    if (this.lastAssistPlayer && this.lastAssistPlayer !== scorer && this.lastAssistPlayer.team === scoringTeam) {
      const aStat = this.playerStatsMap[this.lastAssistPlayer.id];
      if (aStat) {
        aStat.assists++;
        aStat.rating = Math.min(10, Number((aStat.rating + 0.6).toFixed(1)));
      }
    }
    this.lastAssistPlayer = null;

    // Tag matching recent shot event as a Goal (or record dribble-in goal)
    const matchedShot =
      this.lastShotId && this.clock.elapsedTime - this.lastShotTime <= 6.5
        ? this.shotEvents.find((s) => s.id === this.lastShotId && s.team === scoringTeam)
        : undefined;
    if (matchedShot) {
      matchedShot.isGoal = true;
      matchedShot.onTarget = true;
    }
    if (this.hyperMotionShot && this.clock.elapsedTime - this.lastShotTime <= 6.5) {
      this.hyperMotionShot = { ...this.hyperMotionShot, isGoal: true };
      this.hyperMotionShotTimer = 4.2;
    }
    if (!matchedShot) {
      const nx = THREE.MathUtils.clamp((scorer.pos.x + PITCH_HALF_X) / (PITCH_HALF_X * 2), 0, 1);
      const nz = THREE.MathUtils.clamp((scorer.pos.z + PITCH_HALF_Z) / (PITCH_HALF_Z * 2), 0, 1);
      this.shotEvents.push({
        id: `shot-goal-${Date.now()}-${this.shotEvents.length}`,
        team: scoringTeam,
        playerId: scorer.id,
        playerName: scorer.data.name,
        minute: this.getCurrentMatchMinute(),
        nx,
        nz,
        targetYNorm: Number((THREE.MathUtils.clamp(this.ballPos.z / GOAL_HALF_WIDTH, -0.85, 0.85)).toFixed(2)),
        onTarget: true,
        isGoal: true,
        power: 0.82,
      });
      if (scoringTeam === 'home') {
        this.stats.homeShots = Math.max(this.stats.homeShots, this.stats.homeGoals);
        this.stats.homeShotsOnTarget = Math.max(this.stats.homeShotsOnTarget, this.stats.homeGoals);
      } else {
        this.stats.awayShots = Math.max(this.stats.awayShots, this.stats.awayGoals);
        this.stats.awayShotsOnTarget = Math.max(this.stats.awayShotsOnTarget, this.stats.awayGoals);
      }
    }

    this.pushCommentary('goal', scoringTeam, { playerName: scorer.data.name });

    if (this.half === 1) this.addedTimeFirstHalf = Math.min(6, this.addedTimeFirstHalf + 1);
    else this.addedTimeSecondHalf = Math.min(7, this.addedTimeSecondHalf + 1);
    this.stats.addedTimeFirstHalf = this.addedTimeFirstHalf;
    this.stats.addedTimeSecondHalf = this.addedTimeSecondHalf;

    if (shouldCheckVar) {
      this.varReview = {
        active: true,
        title: 'VAR EM ANÁLISE',
        detail: `Checando posição legal de ${scorer.data.name} no lance do gol...`,
        outcome: 'confirmado',
      };
      this.varTimer = 2.4;
      this.varCooldown = 14;
    }

    // Spawn celebration confetti burst at goal mouth
    const gx = scoringTeam === 'home' ? PITCH_HALF_X : -PITCH_HALF_X;
    for (let i = 0; i < this.confettiPool.length; i++) {
      const c = this.confettiPool[i];
      c.pos.set(gx, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 9);
      c.vel.set((Math.random() - 0.5) * 9, 5 + Math.random() * 7, (Math.random() - 0.5) * 9);
      c.life = 2.4;
    }

    audioSynth.playWhistle('short');
    audioSynth.playGoalRoar();
    this.scheduleGoalChant(scoringTeam);
    this.emitHud();
  }

  private stepPlayers(dt: number) {
    this.aiStepTimer += dt;
    if (this.callForPassCooldown > 0) {
      this.callForPassCooldown = Math.max(0, this.callForPassCooldown - dt);
    }

    if (this.lockedPlayerId) {
      const lockIdx = this.getLockedUserIndex();
      if (lockIdx !== -1) this.activeUserIndex = lockIdx;
    }

    // Gather user directional input
    const { ix, iz, sprint: isSprinting } = this.getUserInputVector();

    const manualUserIndex = this.simulationMode ? -1 : this.activeUserIndex;

    // Auto-switch user control if defending and another userSide player is clearly closer
    let userPlayer = this.players[this.activeUserIndex];
    let userDistToBall = userPlayer.pos.distanceTo(this.ballPos);

    if (
      !this.lockedPlayerId &&
      !this.simulationMode &&
      !this.pendingAction &&
      !this.chargingShot &&
      this.lastTouchTeam !== this.userSide &&
      userDistToBall > 9.5
    ) {
      let bestUserIdx = this.activeUserIndex;
      let bestUserDist = userDistToBall;
      for (let i = 0; i < this.players.length; i++) {
        const candidate = this.players[i];
        if (candidate.team !== this.userSide || candidate.role === 'gk') continue;
        const d = candidate.pos.distanceTo(this.ballPos);
        if (d < bestUserDist - 2.5) {
          bestUserDist = d;
          bestUserIdx = i;
        }
      }
      if (bestUserIdx !== this.activeUserIndex) {
        this.activeUserIndex = bestUserIdx;
        userPlayer = this.players[this.activeUserIndex];
        userDistToBall = bestUserDist;
      }
    }

    // Consume buffered pass/through/shot action as soon as active player reaches the ball
    if (!this.simulationMode && this.pendingAction) {
      this.pendingAction.timer -= dt;
      if (this.pendingAction.timer <= 0) {
        this.pendingAction = null;
      } else if (userDistToBall <= 3.1 && this.kickLockTimer <= 0) {
        const act = this.pendingAction;
        this.pendingAction = null;
        if (act.type === 'pass') this.performPass(userPlayer, false);
        else if (act.type === 'through') this.performPass(userPlayer, true);
        else this.performShot(userPlayer, act.power);
        userPlayer = this.players[this.activeUserIndex];
        userDistToBall = userPlayer.pos.distanceTo(this.ballPos);
      }
    }

    // Determine closest chaser for Home AI & Away AI
    let closestHomeChaser: SimPlayer | null = null;
    let closestHomeDist = Infinity;
    let closestAwayChaser: SimPlayer | null = null;
    let closestAwayDist = Infinity;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.role === 'gk') continue;
      if (i === manualUserIndex) continue;
      const d = p.pos.distanceTo(this.ballPos);
      if (p.team === 'home' && d < closestHomeDist) {
        closestHomeDist = d;
        closestHomeChaser = p;
      }
      if (p.team === 'away' && d < closestAwayDist) {
        closestAwayDist = d;
        closestAwayChaser = p;
      }
    }

    if (this.hyperMotionShotTimer > 0) {
      this.hyperMotionShotTimer = Math.max(0, this.hyperMotionShotTimer - dt);
      if (this.hyperMotionShotTimer === 0) this.hyperMotionShot = null;
    }

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.kickAnimTimer > 0) p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);
      if (p.tackleAnimTimer > 0) p.tackleAnimTimer = Math.max(0, p.tackleAnimTimer - dt);
      if (p.trapAnimTimer > 0) p.trapAnimTimer = Math.max(0, p.trapAnimTimer - dt);
      if (p.diveAnimTimer > 0) p.diveAnimTimer = Math.max(0, p.diveAnimTimer - dt);
      if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      if (p.bodyDuelCooldown > 0) p.bodyDuelCooldown = Math.max(0, p.bodyDuelCooldown - dt);
      if (p.bodyDuelAnimTimer > 0) p.bodyDuelAnimTimer = Math.max(0, p.bodyDuelAnimTimer - dt);
      if (p.offBalanceTimer > 0) p.offBalanceTimer = Math.max(0, p.offBalanceTimer - dt);
      if (p.fallTimer > 0) p.fallTimer = Math.max(0, p.fallTimer - dt);
      if (p.clothImpactPulse > 0) p.clothImpactPulse = Math.max(0, p.clothImpactPulse - dt * 2.1);

      // Stamina drain proportional to sprint/movement, physical attribute & hot weather
      if (p.role !== 'gk') {
        const phys = (p.data.physical ?? 74) / 100;
        const speedRatio = Math.min(1.3, p.vel.length() / 9.5);
        const weatherMult = this.weather === 'hot' ? 1.18 : 1.0;
        const drain = (0.28 + speedRatio * 0.62) * (1.18 - phys * 0.35) * weatherMult * dt;
        p.stamina = Math.max(25, p.stamina - drain);
        const pStat = this.playerStatsMap[p.id];
        if (pStat) pStat.stamina = Math.round(p.stamina);
      }

      const staminaMult = p.stamina >= 60 ? 1 : 0.84 + (p.stamina / 60) * 0.16;
      const paceFactor = 0.88 + ((p.data.pace ?? 74) / 100) * 0.26;
      const traitSpeedBoost =
        p.data.fcPlayStyle === 'speed_dribbler' || p.data.fcPlayStyle === 'quick_step' ? 1.05 : 1.0;
      const skillBoost = this.skillBurstPlayerId === p.id && this.skillBurstTimer > 0 ? 1.24 : 1.0;
      const homeCrowdBoost = p.team === 'home' ? 1.025 : 1.0;
      const offBalancePenalty = p.offBalanceTimer > 0 ? 0.87 : 1.0;
      const maxSpeed = 8.6 * paceFactor * staminaMult * traitSpeedBoost * skillBoost * homeCrowdBoost * offBalancePenalty;

      // Determine active shielding state (user hold OR strong AI carrier bracing against close defender)
      let nearestDefender: SimPlayer | null = null;
      let nearestDefDist = 3.2;
      if (p.role !== 'gk' && p.fallTimer <= 0) {
        for (let k = 0; k < this.players.length; k++) {
          const opp = this.players[k];
          if (opp.team === p.team || opp.role === 'gk' || opp.fallTimer > 0) continue;
          const d = p.pos.distanceTo(opp.pos);
          if (d < nearestDefDist) {
            nearestDefDist = d;
            nearestDefender = opp;
          }
        }
      }
      if (i === manualUserIndex) {
        p.isShielding = this.shieldingActive && p.fallTimer <= 0 && userDistToBall <= 2.9;
      } else {
        p.isShielding =
          p.fallTimer <= 0 &&
          p === this.lastTouchPlayer &&
          p.pos.distanceTo(this.ballPos) < 1.8 &&
          nearestDefender !== null &&
          nearestDefDist < 1.95 &&
          (p.data.physical ?? 74) >= 77;
      }

      if (p.fallTimer > 0) {
        // Knocked down: slide friction on turf while recovering
        p.vel.multiplyScalar(Math.pow(0.05, dt));
      } else if (i === manualUserIndex) {
        // User-controlled footballer (auto-magnet toward ball if action is buffered & no input held)
        const len = Math.hypot(ix, iz);
        const shieldScale = p.isShielding ? 0.58 : 1.0;
        if (len > 0.05) {
          const nx = ix / len;
          const nz = iz / len;
          const analogScale = Math.min(1, len);
          const speed = maxSpeed * (isSprinting && !p.isShielding ? 1.24 : 0.72 + 0.28 * analogScale) * shieldScale;
          p.vel.set(nx * speed, 0, nz * speed);
          if (len > 0.25) {
            this.emitTutorialAction('move');
            if (isSprinting && !p.isShielding) this.emitTutorialAction('sprint');
          }
          if (p.isShielding && nearestDefender) {
            // Orient torso/back subtly between opponent and ball while protecting
            _v2.subVectors(p.pos, nearestDefender.pos).setY(0);
            if (_v2.lengthSq() > 0.001) {
              _v2.normalize();
              p.facing = Math.atan2(_v2.x, _v2.z);
            }
          } else {
            p.facing = Math.atan2(nx, nz);
          }
        } else if (this.pendingAction && userDistToBall > 0.5) {
          _v1.subVectors(this.ballPos, p.pos).setY(0).normalize();
          p.vel.copy(_v1).multiplyScalar(maxSpeed * 1.12);
          p.facing = Math.atan2(_v1.x, _v1.z);
        } else {
          p.vel.multiplyScalar(Math.pow(0.01, dt));
          if (p.isShielding && nearestDefender) {
            _v2.subVectors(p.pos, nearestDefender.pos).setY(0);
            if (_v2.lengthSq() > 0.001) {
              _v2.normalize();
              p.facing = Math.atan2(_v2.x, _v2.z);
            }
          }
        }
      } else {
        // AI Controller (FC 27 Authentic: Curved Runs + Reduced AI Defensive Automation)
        const tactics = p.team === 'home' ? this.homeTactics : this.awayTactics;
        const attackDir = p.team === 'home' ? 1 : -1;

        if (p.role === 'gk') {
          // Goalkeeper positioning & diving save logic
          const homeGoalX = p.team === 'home' ? -PITCH_HALF_X + 1.3 : PITCH_HALF_X - 1.3;
          const targetZ = THREE.MathUtils.clamp(this.ballPos.z * 0.42, -GOAL_HALF_WIDTH + 0.55, GOAL_HALF_WIDTH - 0.55);
          _v1.set(homeGoalX - p.pos.x, 0, targetZ - p.pos.z);
          const d = _v1.length();
          if (d > 0.15) {
            _v1.normalize();
            p.vel.copy(_v1).multiplyScalar(Math.min(7.4, d * 5.2));
          } else {
            p.vel.set(0, 0, 0);
          }
          p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);

          // Goalkeeper save / clearance when ball approaches box
          const distBall = p.pos.distanceTo(this.ballPos);
          const gkReach = 2.15 + ((p.data.rating ?? 74) / 100) * 0.45;
          if (distBall < gkReach && this.kickLockTimer <= 0 && this.ballPos.y < GOAL_HEIGHT) {
            p.diveAnimTimer = 0.48;
            p.diveDir = this.ballPos.z >= p.pos.z ? 1 : -1;
            const clearDirX = attackDir;
            const clearZ = (Math.random() - 0.5) * 14;
            this.ballVel.set(clearDirX * 18, 5.2, clearZ);
            this.kickLockTimer = 0.35;
            if (this.lastTouchTeam !== p.team) {
              const gkStat = this.playerStatsMap[p.id];
              if (gkStat) {
                gkStat.saves++;
                gkStat.rating = Math.min(10, Number((gkStat.rating + 0.4).toFixed(1)));
              }
              if (p.team === 'home') this.stats.homeSaves = (this.stats.homeSaves ?? 0) + 1;
              else this.stats.awaySaves = (this.stats.awaySaves ?? 0) + 1;
              audioSynth.playSaveRoar();
              this.pushCommentary('save', p.team, { playerName: p.data.name });
              void this.triggerPressureChant(p.team, 'save');
            }
            this.lastTouchTeam = p.team;
            this.lastTouchPlayer = p;
            this.lastAssistPlayer = null;
            audioSynth.playKick(0.75);
          }
        } else {
          // Tactical Mentality offset
          let mentalityShift = 0;
          if (tactics.mentality === 'defensive') mentalityShift = -7.5 * attackDir;
          else if (tactics.mentality === 'attacking') mentalityShift = 6.5 * attackDir;
          else if (tactics.mentality === 'high_press') mentalityShift = 9.0 * attackDir;

          const teamHasBall = this.lastTouchTeam === p.team;
          const instr = tactics.instructions;
          const overlapShift =
            (instr?.overlapFullbacks || tactics.fullbackRole === 'overlap') &&
            p.role === 'def' &&
            Math.abs(p.baseAnchorZ) > 6 &&
            teamHasBall
              ? 6.5 * attackDir
              : tactics.fullbackRole === 'stay' && p.role === 'def' && Math.abs(p.baseAnchorZ) > 6
                ? -4.5 * attackDir
                : 0;
          const roleShiftX =
            p.role === 'att' && tactics.attackerRole === 'falso9'
              ? -4.0 * attackDir
              : p.role === 'mid' && tactics.midfielderRole === 'box_to_box' && teamHasBall
                ? 3.8 * attackDir
                : p.role === 'mid' && tactics.midfielderRole === 'contencao'
                  ? -4.2 * attackDir
                  : 0;
          const fastCounterShift =
            instr?.fastCounter && p.role === 'att' && teamHasBall ? 5.5 * attackDir : 0;
          const ballPush = (this.ballPos.x - p.baseAnchorX) * (teamHasBall ? 0.42 : 0.28);
          const widthSpread = tactics.width === 'wide' ? 1.16 : tactics.width === 'narrow' ? 0.82 : 1.0;

          let targetX = THREE.MathUtils.clamp(
            p.baseAnchorX + mentalityShift + overlapShift + roleShiftX + fastCounterShift + ballPush,
            -PITCH_HALF_X + 3,
            PITCH_HALF_X - 3
          );
          let targetZ = THREE.MathUtils.clamp(
            p.baseAnchorZ * widthSpread + this.ballPos.z * 0.22,
            -PITCH_HALF_Z + 2,
            PITCH_HALF_Z - 2
          );

          const isDesignatedChaser =
            (p.team === 'away' &&
              p === closestAwayChaser &&
              (manualUserIndex === -1 || this.userSide === 'home' || userDistToBall > 8.5)) ||
            (p.team === 'home' &&
              p === closestHomeChaser &&
              (manualUserIndex === -1 || this.userSide === 'away' || userDistToBall > 8.5));

          // FC 27 Curved Offensive Runs (Corridas em Curva) to beat the offside trap & open angled lanes
          if (teamHasBall && p.role === 'att' && !isDesignatedChaser && p !== this.lastTouchPlayer) {
            const curveArc = Math.sin(this.clock.elapsedTime * 1.55 + p.slotIndex * 1.1) * 4.4;
            const diagonalStretch = Math.sign(p.baseAnchorZ || (p.slotIndex % 2 === 0 ? 1 : -1)) * 2.2;
            targetZ = THREE.MathUtils.clamp(targetZ + curveArc + diagonalStretch, -PITCH_HALF_Z + 2.5, PITCH_HALF_Z - 2.5);
            targetX = THREE.MathUtils.clamp(targetX + 3.2 * attackDir, -PITCH_HALF_X + 3.5, PITCH_HALF_X - 3.5);
          }

          if (isDesignatedChaser) {
            // Reduced AI auto-dive: when defending without high-press, jockey slightly goal-side instead of reckless charging
            if (!teamHasBall && tactics.pressing < 74) {
              targetX = this.ballPos.x - attackDir * 1.05;
              targetZ = this.ballPos.z * 0.96;
            } else {
              targetX = this.ballPos.x;
              targetZ = this.ballPos.z;
            }
          }

          _v1.set(targetX - p.pos.x, 0, targetZ - p.pos.z);
          const dist = _v1.length();
          if (dist > 0.4) {
            _v1.normalize();
            const tightBonus = instr?.tightMarking ? 0.08 : 0;
            const tempoMult = tactics.tempo === 'fast' ? 1.07 : tactics.tempo === 'slow' ? 0.94 : 1.0;
            const pressBoost = (isDesignatedChaser ? 0.95 + tactics.pressing / 350 + tightBonus : 0.88) * tempoMult;
            const spd = Math.min(maxSpeed * pressBoost, dist * 3.5) * (p.isShielding ? 0.62 : 1.0);
            p.vel.copy(_v1).multiplyScalar(spd);
            p.facing = Math.atan2(_v1.x, _v1.z);
          } else {
            p.vel.multiplyScalar(Math.pow(0.05, dt));
          }

          // FC 27 Reduced AI Defensive Automation: defenders hold cover and tackle manually/sparingly
          const ballDist = p.pos.distanceTo(this.ballPos);
          if (
            isDesignatedChaser &&
            this.lastTouchTeam !== p.team &&
            p.tackleCooldown <= 0 &&
            ballDist < 1.82 &&
            (tactics.pressing >= 74 || ballDist < 1.38) &&
            Math.random() < (0.017 + tactics.pressing / 4200)
          ) {
            this.attemptTackle(p);
          }
        }
      }

      // Move & clamp inside pitch
      p.pos.addScaledVector(p.vel, dt);
      p.pos.x = THREE.MathUtils.clamp(p.pos.x, -PITCH_HALF_X - 1.2, PITCH_HALF_X + 1.2);
      p.pos.z = THREE.MathUtils.clamp(p.pos.z, -PITCH_HALF_Z - 1.2, PITCH_HALF_Z + 1.2);

      // Ball Dribbling, Shielding & AI Decision when touching the ball (skipped if knocked down)
      const distToBall = p.pos.distanceTo(this.ballPos);
      const touchRadius = i === manualUserIndex ? 1.38 : 1.15;
      if (p.fallTimer <= 0 && distToBall < touchRadius && this.ballPos.y < 1.35 && this.kickLockTimer <= 0) {
        if (this.lastPassIntendedTarget === p && this.lastTouchPlayer && this.lastTouchPlayer.team === p.team) {
          const passerStat = this.playerStatsMap[this.lastTouchPlayer.id];
          if (passerStat) passerStat.passesCompleted++;
          this.lastAssistPlayer = this.lastTouchPlayer;
          this.lastPassIntendedTarget = null;
        }
        this.lastTouchTeam = p.team;
        this.lastTouchPlayer = p;

        if (p.isShielding && nearestDefender) {
          // Shield the ball smoothly on the opposite side of the pressing opponent
          _v2.subVectors(p.pos, nearestDefender.pos).setY(0);
          if (_v2.lengthSq() > 0.0001) _v2.normalize();
          else _v2.set(Math.sin(p.facing), 0, Math.cos(p.facing));
          const targetBallX = p.pos.x + _v2.x * 0.62;
          const targetBallZ = p.pos.z + _v2.z * 0.62;
          this.ballPos.x = THREE.MathUtils.lerp(this.ballPos.x, targetBallX, 0.45);
          this.ballPos.z = THREE.MathUtils.lerp(this.ballPos.z, targetBallZ, 0.45);
          this.ballVel.set(p.vel.x * 0.9, 0, p.vel.z * 0.9);
        } else if (i === manualUserIndex) {
          // Smooth responsive dribbling ahead of player's cleats (even while off-balance)
          const dribbleSpeed = Math.max(5.2, p.vel.length() * (p.offBalanceTimer > 0 ? 1.04 : 1.14));
          _v2.set(Math.sin(p.facing), 0, Math.cos(p.facing));
          const wobbleZ = p.offBalanceTimer > 0 ? Math.sin(this.clock.elapsedTime * 16) * 0.14 : 0;
          const targetBallX = p.pos.x + _v2.x * 0.88;
          const targetBallZ = p.pos.z + _v2.z * 0.88 + wobbleZ;
          this.ballPos.x = THREE.MathUtils.lerp(this.ballPos.x, targetBallX, 0.35);
          this.ballPos.z = THREE.MathUtils.lerp(this.ballPos.z, targetBallZ, 0.35);
          this.ballVel.set(_v2.x * dribbleSpeed, Math.max(0, this.ballVel.y * 0.2), _v2.z * dribbleSpeed);
        } else if (p.role !== 'gk') {
          if (this.simulationMode && !this.lockedPlayerId && p.team === this.userSide) {
            this.activeUserIndex = i;
          }
          // AI Possession decision: Shoot if in range, Pass if pressured, or Dribble toward goal
          const oppGoalX = p.team === 'home' ? PITCH_HALF_X : -PITCH_HALF_X;
          const distToGoal = Math.hypot(oppGoalX - p.pos.x, p.pos.z);

          if (distToGoal < 22 && Math.random() < 0.08 + (p.team === 'away' ? 0.03 : 0.02)) {
            this.performShot(p, 0.62 + Math.random() * 0.32);
          } else if (Math.random() < 0.055) {
            const tactics = p.team === 'home' ? this.homeTactics : this.awayTactics;
            this.performPass(p, tactics.passingStyle === 'direct' && Math.random() < 0.55);
          } else {
            // AI dribble toward opponent goal
            _v2.set(oppGoalX - p.pos.x, 0, -p.pos.z * 0.35).normalize();
            p.facing = Math.atan2(_v2.x, _v2.z);
            this.ballVel.set(_v2.x * 7.8, 0, _v2.z * 7.8);
          }
        }
      }
    }

    // Mass/Weight/Strength-Weighted Physical Collisions, Staggers & Knockdown Falls
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = a.pos.x - b.pos.x;
        const dz = a.pos.z - b.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < 1.15 && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const totalPush = 1.07 - d;
          const aEffMass = a.bodyMass * (a.isShielding ? 1.38 : 1.0);
          const bEffMass = b.bodyMass * (b.isShielding ? 1.38 : 1.0);
          const totalMass = aEffMass + bEffMass;
          const aShare = bEffMass / totalMass;
          const bShare = aEffMass / totalMass;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x += nx * totalPush * aShare;
          a.pos.z += nz * totalPush * aShare;
          b.pos.x -= nx * totalPush * bShare;
          b.pos.z -= nz * totalPush * bShare;

          // Physical shoulder bump triggers Off-Balance Dribbling, Knockdowns & cloth impact ripples
          if (a.team !== b.team && d < 1.04) {
            const relVel = Math.hypot(a.vel.x - b.vel.x, a.vel.z - b.vel.z);
            const impactForce = THREE.MathUtils.clamp((1.05 - d) * 3.2 + relVel * 0.05, 0.35, 1.0);
            a.clothImpactPulse = Math.max(a.clothImpactPulse, impactForce);
            b.clothImpactPulse = Math.max(b.clothImpactPulse, impactForce);
            if (d < 0.92 && a.fallTimer <= 0 && b.fallTimer <= 0) {
              const massDiff = aEffMass - bEffMass;
              if (relVel > 7.6 && Math.abs(massDiff) > 0.24 && Math.random() < 0.42) {
                const loser = massDiff > 0 ? b : a;
                const winner = massDiff > 0 ? a : b;
                loser.fallDuration = 0.95;
                loser.fallTimer = 0.95;
                loser.fallDir = loser.pos.z >= winner.pos.z ? 1 : -1;
                this.spawnTurfSpray(loser.pos.x, loser.pos.z, nx, nz, 7, 2.2);
                this.stampTurfScar(loser.pos.x, loser.pos.z, loser.facing, 1.15);
              } else if (a === this.lastTouchPlayer && a.pos.distanceTo(this.ballPos) < 2.1 && a.offBalanceTimer <= 0) {
                a.offBalanceTimer = a.isShielding ? 0.28 : 0.56;
                a.offBalanceDir = b.pos.z >= a.pos.z ? -1 : 1;
              } else if (b === this.lastTouchPlayer && b.pos.distanceTo(this.ballPos) < 2.1 && b.offBalanceTimer <= 0) {
                b.offBalanceTimer = b.isShielding ? 0.28 : 0.56;
                b.offBalanceDir = a.pos.z >= b.pos.z ? -1 : 1;
              }
            }
          }
        }
      }
    }
  }

  private updateVisualsAndCamera(dt: number) {
    // Scroll perimeter LED boards smoothly
    if (this.ledTex) {
      this.ledTex.offset.x = (this.ledTex.offset.x + dt * 0.09) % 1;
    }

    // Flutter corner flags
    const nowSec = this.clock.elapsedTime;
    for (let i = 0; i < this.cornerFlags.length; i++) {
      this.cornerFlags[i].rotation.y = Math.sin(nowSec * 6 + i) * 0.25;
    }

    // Update Ball & Shadow (with HyperMotion Magnus Spin)
    this.ballMesh.position.copy(this.ballPos);
    const ballSpeed = this.ballVel.length();
    if (ballSpeed > 0.1) {
      this.ballMesh.rotation.x += (this.ballVel.z / BALL_RADIUS) * dt;
      this.ballMesh.rotation.z -= (this.ballVel.x / BALL_RADIUS) * dt;
      this.ballMesh.rotation.y += this.ballSpin.y * dt * 2.4;
    }
    this.ballShadow.position.set(this.ballPos.x, 0.02, this.ballPos.z);
    const heightFade = Math.max(0.25, 1 - this.ballPos.y * 0.08);
    this.ballShadow.scale.setScalar(heightFade);

    // Net ripple feedback
    if (this.netRippleHome > 0) {
      this.netRippleHome = Math.max(0, this.netRippleHome - dt * 2.5);
      this.homeNetMesh.scale.x = 1 + Math.sin(nowSec * 28) * 0.08 * this.netRippleHome;
    }
    if (this.netRippleAway > 0) {
      this.netRippleAway = Math.max(0, this.netRippleAway - dt * 2.5);
      this.awayNetMesh.scale.x = 1 + Math.sin(nowSec * 28) * 0.08 * this.netRippleAway;
    }

    // Animate Articulated 3D Crowd (head, torso, legs & raising cheering arms!) + waving crest/organizada flags
    if (this.crowdJumpBoost > 0) {
      this.crowdJumpBoost = Math.max(0, this.crowdJumpBoost - dt * 0.36);
    }
    const chanting = audioSynth.isChanting();
    const isTrophyNow = this.trophyLiftTimer > 0;
    const beatPulse = chanting ? Math.abs(Math.sin(audioSynth.getChantBeatPhase() * Math.PI)) : 0;
    const jumpAmp = 0.04 + this.crowdJumpBoost * 0.34 + beatPulse * 0.22 + (isTrophyNow ? 0.26 : 0);
    const cheerLift = this.crowdJumpBoost > 0.3 || chanting || this.phase === 'intro' || isTrophyNow ? 1 : 0;

    for (let i = 0; i < this.crowdCount; i++) {
      const ct = this.crowdTransforms[i];
      const jump =
        Math.abs(Math.sin(nowSec * (3.6 + this.crowdJumpBoost * 3.8 + (chanting || isTrophyNow ? 2.4 : 0)) + ct.phase)) *
        jumpAmp;
      const s = ct.scale;
      const baseY = ct.y + jump;
      const armWave = Math.sin(nowSec * (6.2 + cheerLift * 4.5) + ct.phase * 1.3);
      const armRaise = cheerLift > 0 ? 0.92 + Math.max(0, armWave) * 0.55 : 0.1 + Math.abs(armWave) * 0.08;
      const sinY = Math.sin(ct.yaw);
      const cosY = Math.cos(ct.yaw);

      // Legs anchored on stand step
      _dummy.position.set(ct.x, baseY + 0.16 * s, ct.z);
      _dummy.rotation.set(0, ct.yaw, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.crowdLegsMesh.setMatrixAt(i, _dummy.matrix);

      // Torso (Jersey)
      _dummy.position.set(ct.x, baseY + 0.58 * s, ct.z);
      _dummy.updateMatrix();
      this.crowdMesh.setMatrixAt(i, _dummy.matrix);

      // Head
      _dummy.position.set(ct.x, baseY + 1.02 * s, ct.z);
      _dummy.updateMatrix();
      this.crowdHeadMesh.setMatrixAt(i, _dummy.matrix);

      // Left cheering arm
      const sideX = cosY * 0.26 * s;
      const sideZ = -sinY * 0.26 * s;
      _dummy.position.set(ct.x - sideX, baseY + (0.64 + armRaise * 0.34) * s, ct.z - sideZ);
      _dummy.rotation.set(armRaise * 2.55 + armWave * 0.18, ct.yaw, cheerLift > 0 ? 0.24 : 0.06);
      _dummy.updateMatrix();
      this.crowdArmLMesh.setMatrixAt(i, _dummy.matrix);

      // Right cheering arm
      _dummy.position.set(ct.x + sideX, baseY + (0.64 + armRaise * 0.34) * s, ct.z + sideZ);
      _dummy.rotation.set(armRaise * 2.55 - armWave * 0.18, ct.yaw, cheerLift > 0 ? -0.24 : -0.06);
      _dummy.updateMatrix();
      this.crowdArmRMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.crowdMesh.instanceMatrix.needsUpdate = true;
    this.crowdHeadMesh.instanceMatrix.needsUpdate = true;
    this.crowdLegsMesh.instanceMatrix.needsUpdate = true;
    this.crowdArmLMesh.instanceMatrix.needsUpdate = true;
    this.crowdArmRMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.crowdFlags.length; i++) {
      const f = this.crowdFlags[i];
      const waveSpeed = chanting || this.phase === 'intro' || isTrophyNow ? 7.4 : 2.6;
      const waveAmp = chanting || this.phase === 'intro' || isTrophyNow ? 0.36 : 0.12;
      f.mesh.rotation.z = Math.sin(nowSec * waveSpeed + f.phaseOffset) * waveAmp;
      f.mesh.position.y =
        f.baseY +
        Math.sin(nowSec * waveSpeed * 0.5 + f.phaseOffset) *
          (chanting || this.phase === 'intro' || isTrophyNow ? 0.52 : 0.14);
    }

    // Animate Decisive Match Bandeirões (fabric ripple + unroll) & Stand Mosaics (wave flip)
    if (this.decisiveEntranceActive && (this.tifoBanners.length > 0 || this.mosaicMesh)) {
      const targetTifo =
        this.phase === 'intro'
          ? 1.0
          : this.phase === 'goal'
          ? 0.72
          : this.trophyLiftTimer > 0
          ? 0.9
          : 0.0;
      this.tifoDisplayAmount = THREE.MathUtils.damp(
        this.tifoDisplayAmount,
        targetTifo,
        targetTifo > this.tifoDisplayAmount ? 2.4 : 1.7,
        dt
      );
      const showTifo = this.tifoDisplayAmount > 0.025;
      const beatBoost = chanting ? beatPulse * 0.35 : 0;

      for (let i = 0; i < this.tifoBanners.length; i++) {
        const b = this.tifoBanners[i];
        b.mesh.visible = showTifo;
        if (!showTifo) continue;

        const env = this.tifoDisplayAmount;
        b.mesh.scale.set(1, Math.max(0.08, env), 1);
        b.mesh.position.set(
          b.basePos.x,
          b.basePos.y - (1 - env) * (b.height * 0.35) + Math.sin(nowSec * 2.1 + b.phaseOffset) * 0.18 * env,
          b.basePos.z
        );
        const mat = b.mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.min(0.96, env * 1.15);

        const posAttr = b.mesh.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const base = b.basePositions;
        const waveAmp = (0.36 + beatBoost * 0.45) * env;
        const speed = 2.8 + (chanting ? 1.8 : 0);
        for (let v = 0; v < posAttr.count; v++) {
          const idx3 = v * 3;
          const bx = base[idx3];
          const by = base[idx3 + 1];
          const ripple =
            Math.sin(bx * 0.28 + nowSec * speed + b.phaseOffset) * 0.65 +
            Math.cos(by * 0.45 + nowSec * (speed * 0.72) + b.phaseOffset) * 0.35;
          arr[idx3 + 2] = base[idx3 + 2] + ripple * waveAmp;
        }
        posAttr.needsUpdate = true;
      }

      if (this.mosaicMesh) {
        this.mosaicMesh.visible = showTifo;
        if (showTifo) {
          const env = this.tifoDisplayAmount;
          const waveSpeed = chanting ? 4.4 : 2.9;
          for (let i = 0; i < this.mosaicCards.length; i++) {
            const c = this.mosaicCards[i];
            const wave = Math.sin(nowSec * waveSpeed - c.wavePhase);
            const lift = Math.max(0, wave * 0.5 + 0.5);
            const cardScale = env * (0.68 + lift * 0.38 + beatBoost * 0.28);
            _dummy.position.set(c.x, c.y + lift * 0.75 * env, c.z);
            _dummy.rotation.set(
              c.tiltX + (wave * 0.24 - 0.12) * env,
              c.rotY,
              0
            );
            _dummy.scale.set(cardScale, cardScale, 1);
            _dummy.updateMatrix();
            this.mosaicMesh.setMatrixAt(i, _dummy.matrix);
          }
          this.mosaicMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // Update Real-Life Touchline Trophy Lift Choreography, Volumetric Beams, Spotlight Strobe & Dual Halo Rings
    const trophyProgress =
      this.trophyLiftTimer > 0
        ? Math.min(1, 1 - this.trophyLiftTimer / Math.max(0.1, this.trophyCeremonyDuration))
        : 0;
    if (this.trophyCupLiftGroup) {
      if (this.trophyLiftTimer > 0) {
        this.trophyLiftTimer = Math.max(0, this.trophyLiftTimer - dt);
        const p = trophyProgress;

        // Automatic champion club / national anthem starts right as the captain grabs and lifts the trophy!
        if (!this.trophyAnthemFired && p >= 0.3) {
          this.trophyAnthemFired = true;
          const champClub =
            this.trophyWinnerSide === 'home' ? this.config.homeClub : this.config.awayClub;
          const champAnthem = getClubAnthem(champClub);
          this.playAnthem(champAnthem, this.trophyWinnerSide);
        }

        // Second celebratory volley timed RIGHT as the captain thrusts the cup to the sky!
        if (!this.trophySecondVolleyFired && p >= 0.42) {
          this.trophySecondVolleyFired = true;
          this.fireTrophyConfettiVolley(this.trophyWinnerSide, 1.0);
          this.launchFireworkRocket(-11);
          this.launchFireworkRocket(0);
          this.launchFireworkRocket(12);
        }

        // Rhythmic 3D Fireworks rockets launching behind the South stand in the champion's colors
        this.fireworkRocketCooldown -= dt;
        if (this.fireworkRocketCooldown <= 0 && p < 0.92) {
          const intense = p >= 0.32 && p <= 0.86;
          this.fireworkRocketCooldown = intense
            ? 0.42 + Math.random() * 0.35
            : 0.75 + Math.random() * 0.45;
          this.launchFireworkRocket();
          if (intense && Math.random() < 0.45) {
            this.launchFireworkRocket((Math.random() - 0.5) * 34);
          }
        }

        // Continuous overhead chuva de papel picado strictly in champion club colors
        this.paperRainCooldown -= dt;
        if (this.paperRainCooldown <= 0) {
          this.paperRainCooldown = 0.038;
          for (let k = 0; k < 3; k++) {
            const idx = this.paperRainCursor % this.paperRainPool.length;
            this.paperRainCursor++;
            if (this.paperRainPool[idx].life <= 0.2) {
              this.spawnSinglePaperRain(idx);
            }
          }
        }

        // Cup sits on plinth during gather (0..0.34), rises into captain's overhead hands (0.34..0.50), holds triumphant (0.50..0.90), lowers gently
        let liftEnv = 0;
        if (p < 0.34) {
          liftEnv = 0;
        } else if (p < 0.5) {
          const u = (p - 0.34) / 0.16;
          liftEnv = 1 - Math.pow(1 - u, 3);
        } else if (p < 0.9) {
          liftEnv = 1 + Math.sin(((p - 0.5) / 0.4) * Math.PI) * 0.08 + Math.abs(Math.sin(nowSec * 5.2)) * 0.1;
        } else {
          const u = (p - 0.9) / 0.1;
          liftEnv = 1 - u * u;
        }

        // Lift cup right above the captain's head as he hoists it!
        const cupTargetY = liftEnv * 1.48;
        const cupTargetZ = liftEnv * -0.92;
        this.trophyCupLiftGroup.position.y = THREE.MathUtils.damp(
          this.trophyCupLiftGroup.position.y,
          cupTargetY,
          10,
          dt
        );
        this.trophyCupLiftGroup.position.z = THREE.MathUtils.damp(
          this.trophyCupLiftGroup.position.z,
          cupTargetZ,
          10,
          dt
        );
        this.trophyCupLiftGroup.rotation.y += dt * (1.2 + liftEnv * 2.1);
        this.trophyCupLiftGroup.rotation.z = Math.sin(nowSec * 4.5) * 0.11 * liftEnv;

        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 7.5);
        if (this.trophySpotLight) {
          this.trophySpotLight.intensity = 3.2 + Math.max(0.35, liftEnv) * (6.8 + pulse * 3.2);
          this.trophySpotLight.color.lerpColors(
            this.trophySpotGoldColor,
            this.trophySpotClubColor,
            pulse * 0.35 * Math.max(0.25, liftEnv)
          );
        }
        if (this.trophyCeremonyRing) {
          const wave = (nowSec * 1.4) % 1;
          this.trophyCeremonyRing.scale.setScalar(1 + wave * 4.2);
          (this.trophyCeremonyRing.material as THREE.MeshBasicMaterial).opacity =
            (1 - wave) * 0.72 * Math.max(0.35, liftEnv);
        }
        if (this.trophyCeremonyRingB) {
          const waveB = (nowSec * 1.4 + 0.5) % 1;
          this.trophyCeremonyRingB.scale.setScalar(1 + waveB * 4.6);
          (this.trophyCeremonyRingB.material as THREE.MeshBasicMaterial).opacity =
            (1 - waveB) * 0.62 * Math.max(0.35, liftEnv);
        }
        for (const beam of this.trophyCeremonyBeams) {
          beam.mesh.rotation.z = beam.baseZ + Math.sin(nowSec * 1.85 + beam.phase) * 0.24;
          beam.mat.opacity = (0.14 + pulse * 0.09) * Math.max(0.45, liftEnv);
        }
      } else {
        this.trophyCupLiftGroup.position.y = THREE.MathUtils.damp(this.trophyCupLiftGroup.position.y, 0, 8, dt);
        this.trophyCupLiftGroup.position.z = THREE.MathUtils.damp(this.trophyCupLiftGroup.position.z, 0, 8, dt);
        this.trophyCupLiftGroup.rotation.z = THREE.MathUtils.damp(this.trophyCupLiftGroup.rotation.z, 0, 8, dt);
        if (this.trophySpotLight) {
          this.trophySpotLight.intensity = THREE.MathUtils.damp(this.trophySpotLight.intensity, 3.2, 6, dt);
          this.trophySpotLight.color.lerp(this.trophySpotGoldColor, Math.min(1, dt * 4));
        }
        if (this.trophyCeremonyRing) {
          (this.trophyCeremonyRing.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
            (this.trophyCeremonyRing.material as THREE.MeshBasicMaterial).opacity,
            0,
            8,
            dt
          );
        }
        if (this.trophyCeremonyRingB) {
          (this.trophyCeremonyRingB.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.damp(
            (this.trophyCeremonyRingB.material as THREE.MeshBasicMaterial).opacity,
            0,
            8,
            dt
          );
        }
        for (const beam of this.trophyCeremonyBeams) {
          beam.mat.opacity = THREE.MathUtils.damp(beam.mat.opacity, 0, 6, dt);
        }
      }
    }

    // Update Celebration Confetti (aerodynamic flutter + gravity + final hide flush)
    let activeConfetti = false;
    for (let i = 0; i < this.confettiPool.length; i++) {
      const c = this.confettiPool[i];
      if (c.life > 0) {
        activeConfetti = true;
        c.life -= dt;
        c.vel.y -= 5.8 * dt;
        c.vel.x *= Math.pow(0.55, dt);
        c.vel.z *= Math.pow(0.55, dt);
        c.vel.x += Math.sin(nowSec * 4.2 + i * 0.5) * 0.9 * dt;
        c.pos.addScaledVector(c.vel, dt);
        if (c.pos.y < 0.03) {
          c.pos.y = 0.03;
          c.vel.y = 0;
          c.vel.x *= 0.8;
          c.vel.z *= 0.8;
        } else {
          c.rot.x += dt * 6;
          c.rot.y += dt * 5;
          c.rot.z += dt * 4;
        }
        _dummy.position.copy(c.pos);
        _dummy.rotation.copy(c.rot);
        const s = Math.min(1, c.life * 1.1);
        _dummy.scale.set(s, s, s);
      } else {
        _dummy.position.set(0, -20, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (activeConfetti || this.confettiDirtyFlush) {
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      this.confettiDirtyFlush = activeConfetti;
    }

    // Update 3D Firework Rockets (ascending glowing streaks that detonate into club-colored shells)
    for (let i = this.fireworkRockets.length - 1; i >= 0; i--) {
      const r = this.fireworkRockets[i];
      r.vel.y -= 3.8 * dt;
      r.pos.addScaledVector(r.vel, dt);
      r.trailTimer -= dt;
      if (r.trailTimer <= 0) {
        r.trailTimer = 0.032;
        const idx = this.fireworkCursor % this.fireworkPool.length;
        this.fireworkCursor++;
        const tp = this.fireworkPool[idx];
        tp.pos.copy(r.pos);
        tp.vel.set((Math.random() - 0.5) * 0.9, -1.8, (Math.random() - 0.5) * 0.9);
        tp.maxLife = 0.34;
        tp.life = 0.34;
        tp.size = 0.55;
        tp.drag = 0.4;
        tp.gravity = 2.0;
        this.fireworkMesh.setColorAt(idx, r.secondary);
        if (this.fireworkMesh.instanceColor) this.fireworkMesh.instanceColor.needsUpdate = true;
        this.fireworkDirtyFlush = true;
      }
      if (r.pos.y >= r.targetY || r.vel.y <= 0.5) {
        this.spawnFireworkBurst(r.pos.x, r.pos.y, r.pos.z, r.color, r.secondary, 56);
        this.fireworkRockets.splice(i, 1);
      }
    }

    if (this.fireworkFlashLight && this.fireworkFlashLight.intensity > 0.05) {
      this.fireworkFlashLight.intensity = THREE.MathUtils.damp(
        this.fireworkFlashLight.intensity,
        0,
        5.5,
        dt
      );
    }

    // Update 3D Firework Sparks Pool
    let activeFireworks = false;
    for (let i = 0; i < this.fireworkPool.length; i++) {
      const fp = this.fireworkPool[i];
      if (fp.life > 0) {
        activeFireworks = true;
        fp.life -= dt;
        fp.vel.y -= fp.gravity * dt;
        const damping = Math.pow(fp.drag, dt);
        fp.vel.x *= damping;
        fp.vel.z *= damping;
        fp.vel.y *= Math.pow(0.7, dt);
        fp.pos.addScaledVector(fp.vel, dt);
        const u = Math.max(0, fp.life / fp.maxLife);
        const twinkle = 0.72 + 0.28 * Math.sin(nowSec * 22 + i * 1.3);
        const s = fp.size * Math.pow(u, 0.65) * twinkle;
        _dummy.position.copy(fp.pos);
        _dummy.rotation.set(nowSec * 4 + i, nowSec * 3, 0);
        _dummy.scale.set(s, s, s);
      } else {
        _dummy.position.set(0, -30, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.fireworkMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (activeFireworks || this.fireworkDirtyFlush) {
      this.fireworkMesh.instanceMatrix.needsUpdate = true;
      this.fireworkDirtyFlush = activeFireworks;
    }

    // Update Continuous Champion-Colored Papel Picado Rain
    let activePaperRain = false;
    for (let i = 0; i < this.paperRainPool.length; i++) {
      const p = this.paperRainPool[i];
      if (p.life > 0) {
        activePaperRain = true;
        p.life -= dt;
        if (p.pos.y > 0.035) {
          p.vel.y = Math.max(-2.15, p.vel.y - 1.65 * dt);
          p.vel.x += Math.sin(nowSec * 3.1 + p.swirlPhase) * 1.35 * dt;
          p.vel.z += Math.cos(nowSec * 2.7 + p.swirlPhase) * 1.15 * dt;
          p.vel.x *= Math.pow(0.45, dt);
          p.vel.z *= Math.pow(0.45, dt);
          p.pos.addScaledVector(p.vel, dt);
          p.rot.x += p.rotSpeed.x * dt;
          p.rot.y += p.rotSpeed.y * dt;
          p.rot.z += p.rotSpeed.z * dt;
        } else {
          p.pos.y = 0.035;
          p.vel.set(0, 0, 0);
          p.rot.x = Math.PI * 0.5;
        }
        const fade = Math.min(1, Math.max(0, p.life / 0.85));
        _dummy.position.copy(p.pos);
        _dummy.rotation.copy(p.rot);
        _dummy.scale.set(p.scaleX * fade, p.scaleY * fade, fade);
      } else {
        _dummy.position.set(0, -25, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.paperRainMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (activePaperRain || this.paperRainDirtyFlush) {
      this.paperRainMesh.instanceMatrix.needsUpdate = true;
      this.paperRainDirtyFlush = activePaperRain;
    }

    // Update Pooled Turf & Dirt Clod Spray Particles
    let activeTurf = false;
    for (let i = 0; i < this.turfSprayPool.length; i++) {
      const t = this.turfSprayPool[i];
      if (t.life > 0) {
        activeTurf = true;
        t.life -= dt;
        t.vel.y -= 13.5 * dt;
        t.pos.addScaledVector(t.vel, dt);
        if (t.pos.y < 0.02) {
          t.pos.y = 0.02;
          t.vel.x *= 0.65;
          t.vel.z *= 0.65;
          t.vel.y = 0;
        }
        t.rot.x += dt * 7;
        t.rot.y += dt * 5;
        _dummy.position.copy(t.pos);
        _dummy.rotation.copy(t.rot);
        const s = Math.max(0, Math.min(1.15, (t.life / t.maxLife) * 1.15));
        _dummy.scale.set(s, s * 0.85, s);
      } else {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.turfSprayMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (activeTurf) this.turfSprayMesh.instanceMatrix.needsUpdate = true;

    // Update Stadium Pyrotechnic Flare Smoke behind Goal Stands
    let activePyro = false;
    for (let i = 0; i < this.pyroPool.length; i++) {
      const py = this.pyroPool[i];
      if (py.life > 0) {
        activePyro = true;
        py.life -= dt;
        py.pos.addScaledVector(py.vel, dt);
        py.vel.x += Math.sin(nowSec * 1.4 + i) * 0.3 * dt;
        const prog = 1 - Math.max(0, py.life) / py.maxLife;
        const sc = py.baseScale * (0.7 + prog * 2.1) * (py.life < 0.5 ? py.life * 2 : 1);
        _dummy.position.copy(py.pos);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(sc, sc * 0.9, sc);
      } else {
        _dummy.position.set(0, -30, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.pyroSmokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (activePyro) this.pyroSmokeMesh.instanceMatrix.needsUpdate = true;

    // Update 3D Stadium Rain Streaks
    if (this.rainMesh && this.rainMesh.visible) {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const drop = this.rainDrops[i];
        drop.y -= drop.speed * dt;
        drop.x -= 2.2 * dt;
        if (drop.y < 0) {
          drop.y = 26 + Math.random() * 4;
          drop.x = (Math.random() - 0.5) * 96;
          drop.z = (Math.random() - 0.5) * 66;
        }
        _dummy.position.set(drop.x, drop.y, drop.z);
        _dummy.rotation.set(0.06, 0, -0.09);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Multi-Joint Articulated 3D Player Rigs (including REAL-LIFE Trophy Ceremony Squad Gather & Lift!)
    for (let idx = 0; idx < this.players.length; idx++) {
      const p = this.players[idx];
      const ceremonySlot =
        this.trophyLiftTimer > 0 && p.team === this.trophyWinnerSide
          ? this.trophyPlayerSlots.get(idx) ?? null
          : null;
      if (ceremonySlot) {
        // Every winning player smoothly sprints from their pitch position to gather around the captain & trophy!
        const dxSlot = ceremonySlot.x - p.pos.x;
        const dzSlot = ceremonySlot.z - p.pos.z;
        const distSlot = Math.hypot(dxSlot, dzSlot);
        if (distSlot > 0.25) {
          const moveSpd = Math.min(distSlot * 2.6, 8.8);
          p.vel.set((dxSlot / distSlot) * moveSpd, 0, (dzSlot / distSlot) * moveSpd);
          p.pos.x += p.vel.x * dt;
          p.pos.z += p.vel.z * dt;
          p.facing = Math.atan2(dxSlot, dzSlot);
        } else {
          p.vel.set(0, 0, 0);
          p.pos.x = THREE.MathUtils.damp(p.pos.x, ceremonySlot.x, 8, dt);
          p.pos.z = THREE.MathUtils.damp(p.pos.z, ceremonySlot.z, 8, dt);
          p.facing = THREE.MathUtils.damp(p.facing, ceremonySlot.facing, 7, dt);
        }
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;

      const spd = p.vel.length();
      if (spd > 0.35) {
        const prevSin = Math.sin(p.gaitPhase);
        p.gaitPhase += dt * (4.8 + spd * 1.15);
        if (
          spd > 7.4 &&
          ((prevSin < 0 && Math.sin(p.gaitPhase) >= 0) || (prevSin > 0 && Math.sin(p.gaitPhase) <= 0))
        ) {
          this.spawnTurfSpray(p.pos.x, p.pos.z, -p.vel.x / spd, -p.vel.z / spd, 2, 1.5);
        }
      }

      const dFacingRaw = p.facing - p.prevFacing;
      const dFacing = Math.atan2(Math.sin(dFacingRaw), Math.cos(dFacingRaw));
      p.prevFacing = p.facing;
      const targetLean = spd > 2.2 ? THREE.MathUtils.clamp(-dFacing * (spd * 0.55), -0.34, 0.34) : 0;
      p.turnLean = THREE.MathUtils.damp(p.turnLean, targetLean, 9.5, dt);
      if (Math.abs(p.turnLean) > 0.25 && spd > 7.2 && Math.random() < 0.04) {
        this.stampTurfScar(p.pos.x, p.pos.z, p.facing, 0.72);
      }

      const isCelebratingGoal = this.phase === 'goal' && this.lastGoalTeam === p.team;
      const isSkillMove = this.skillBurstPlayerId === p.id && this.skillBurstTimer > 0;
      const ceremonyLiftProg =
        trophyProgress <= 0.28 ? 0 : Math.min(1, (trophyProgress - 0.28) / 0.55);
      let animMode:
        | 'idle'
        | 'run'
        | 'shield'
        | 'trap'
        | 'skill'
        | 'duel'
        | 'fall'
        | 'kick'
        | 'tackle'
        | 'celebrate'
        | 'dive'
        | 'trophy_lift'
        | 'trophy_cheer' = 'idle';
      if (ceremonySlot && spd < 1.1) {
        animMode = idx === this.trophyCaptainIndex ? 'trophy_lift' : 'trophy_cheer';
      } else if (ceremonySlot) animMode = 'run';
      else if (p.diveAnimTimer > 0) animMode = 'dive';
      else if (p.fallTimer > 0) animMode = 'fall';
      else if (p.tackleAnimTimer > 0) animMode = 'tackle';
      else if (p.kickAnimTimer > 0) animMode = 'kick';
      else if (p.trapAnimTimer > 0) animMode = 'trap';
      else if (p.bodyDuelAnimTimer > 0) animMode = 'duel';
      else if (isSkillMove) animMode = 'skill';
      else if (isCelebratingGoal) animMode = 'celebrate';
      else if (p.isShielding) animMode = 'shield';
      else if (spd > 0.35) animMode = 'run';

      const kickDur = p.kickAnimDuration || 0.36;
      const offBalAmt = p.offBalanceTimer > 0 ? p.offBalanceDir * Math.min(1, p.offBalanceTimer * 2.1) : 0;
      const isGroupDance =
        this.activeGoalCelebrationStyle === 'passinho_jamal' ||
        this.activeGoalCelebrationStyle === 'griddy' ||
        this.activeGoalCelebrationStyle === 'paqueta_dance' ||
        this.activeGoalCelebrationStyle === 'baila_vini';
      const teammateVariant =
        p === this.lastTouchPlayer || (isGroupDance && idx % 2 === 0)
          ? this.activeGoalCelebrationStyle
          : (['fist_pump', 'jump_dance', 'knee_slide', 'siuuu', 'passinho_jamal'] as const)[idx % 5];
      animateArticulatedCharacter(p.rig, {
        dt,
        elapsed: nowSec + idx * 0.37,
        speed: spd,
        gaitPhase: p.gaitPhase,
        mode: animMode,
        trophyLiftProgress: ceremonyLiftProg,
        kickProgress: p.kickAnimTimer > 0 ? 1 - p.kickAnimTimer / kickDur : 0,
        trapProgress: p.trapAnimTimer > 0 ? 1 - p.trapAnimTimer / 0.3 : 0,
        skillProgress: isSkillMove ? 1 - this.skillBurstTimer / 0.62 : 0,
        duelProgress: p.bodyDuelAnimTimer > 0 ? 1 - p.bodyDuelAnimTimer / 0.34 : 0,
        tackleProgress: p.tackleAnimTimer > 0 ? 1 - p.tackleAnimTimer / 0.42 : 0,
        fallProgress: p.fallTimer > 0 ? 1 - p.fallTimer / Math.max(0.1, p.fallDuration) : 0,
        fallDir: p.fallDir,
        turnLean: p.turnLean,
        offBalanceAmount: offBalAmt,
        celebrationStyle: teammateVariant,
        preferredFoot: p.data.preferredFoot ?? 'Direito',
        runningStyle: p.data.runningStyle ?? (p.role === 'att' ? 'explosivo' : p.role === 'mid' ? 'elegante' : 'potente'),
        shootingStyle: p.data.shootingStyle ?? 'colocado',
        diveDir: p.diveDir,
        diveProgress: p.diveAnimTimer > 0 ? p.diveAnimTimer / 0.48 : 0,
      });

      if (p.rig.clothUniforms) {
        const cu = p.rig.clothUniforms;
        cu.uClothTime.value = nowSec + idx * 0.43;
        cu.uClothSpeed.value = THREE.MathUtils.clamp(spd / 8.8 + Math.abs(p.turnLean) * 0.45, 0, 1.25);
        const duelImpulse = Math.max(
          p.clothImpactPulse,
          p.offBalanceTimer > 0 ? Math.min(1, p.offBalanceTimer * 2.0) : 0,
          p.tackleAnimTimer > 0 ? 0.9 : 0,
          p.diveAnimTimer > 0 ? 0.75 : 0
        );
        cu.uClothImpact.value = duelImpulse;
        cu.uClothImpactDir.value = p.offBalanceTimer > 0 ? p.offBalanceDir : idx % 2 === 0 ? 1 : -1;
        cu.uClothSweat.value = THREE.MathUtils.clamp(
          (100 - p.stamina) / 95 + (this.weather === 'rain' ? 0.82 : this.weather === 'hot' ? 0.32 : 0),
          0,
          1
        );
      }
    }

    // Update Articulated 3D Touchline Coaches (Emotional Reactions + Tactical Sideline Gestures)
    const curMinForCoach = this.getCurrentMatchMinute();
    const resolveCoachMode = (
      team: 'home' | 'away',
      emotion: 'idle' | 'angry' | 'calm'
    ): 'celebrate' | 'coach_angry' | 'coach_calm' | 'coach_sideline' => {
      if (this.phase === 'goal' && this.lastGoalTeam === team) return 'celebrate';
      if (emotion === 'angry') return 'coach_angry';
      const ownGoals = team === 'home' ? this.stats.homeGoals : this.stats.awayGoals;
      const oppGoals = team === 'home' ? this.stats.awayGoals : this.stats.homeGoals;
      if (curMinForCoach >= 72 && ownGoals > oppGoals) return 'coach_calm';
      return 'coach_sideline';
    };

    if (this.homeCoachRig) {
      animateArticulatedCharacter(this.homeCoachRig, {
        dt,
        elapsed: nowSec,
        speed: 0,
        gaitPhase: 0,
        mode: resolveCoachMode('home', this.coachEmotionHome),
        sidelineStyle: this.homeCoachStyle,
      });
    }
    if (this.awayCoachRig) {
      animateArticulatedCharacter(this.awayCoachRig, {
        dt,
        elapsed: nowSec + 1.4,
        speed: 0,
        gaitPhase: 0,
        mode: resolveCoachMode('away', this.coachEmotionAway),
        sidelineStyle: this.awayCoachStyle,
      });
    }

    // Animate Living Dugout Substitute Players (jumping and cheering on goals)
    for (let b = 0; b < this.homeBenchRigs.length; b++) {
      animateArticulatedCharacter(this.homeBenchRigs[b], {
        dt,
        elapsed: nowSec + b * 0.45,
        speed: 0,
        gaitPhase: 0,
        mode: this.phase === 'goal' && this.lastGoalTeam === 'home' ? 'bench_cheer' : 'idle',
      });
    }
    for (let b = 0; b < this.awayBenchRigs.length; b++) {
      animateArticulatedCharacter(this.awayBenchRigs[b], {
        dt,
        elapsed: nowSec + b * 0.52 + 1.1,
        speed: 0,
        gaitPhase: 0,
        mode: this.phase === 'goal' && this.lastGoalTeam === 'away' ? 'bench_cheer' : 'idle',
      });
    }

    // Active User Player Ring & Aim Arrow (respecting Tela Limpa visibility toggle)
    this.activeRing.visible = this.showPitchIndicators;
    this.aimArrow.visible = this.showPitchIndicators;
    const active = this.players[this.activeUserIndex];
    this.activeRing.position.set(active.pos.x, 0.035, active.pos.z);
    const arrowDist = 1.05 + this.shotPower * 0.4;
    this.aimArrow.position.set(
      active.pos.x + Math.sin(active.facing) * arrowDist,
      0.04,
      active.pos.z + Math.cos(active.facing) * arrowDist
    );
    this.aimArrow.rotation.z = active.facing - Math.PI;

    // Smooth Exponential Damping Broadcast Camera
    const bx = THREE.MathUtils.clamp(this.ballPos.x, -30, 30);
    const bz = THREE.MathUtils.clamp(this.ballPos.z, -16, 16);

    if (this.trophyLiftTimer > 0) {
      // Cinematic sweeping trophy lift camera framing captain + gathered squad + roaring 3D crowd + banners!
      const podX = this.trophyPodiumWorldPos.x;
      const podZ = this.trophyPodiumWorldPos.z;
      const sweepAng = Math.sin(trophyProgress * Math.PI * 1.15 - 0.45) * 0.42;
      const camDist = 9.2 - Math.sin(trophyProgress * Math.PI) * 1.8;
      _camTargetPos.set(
        podX + 3.8 + Math.sin(sweepAng) * camDist,
        3.4 + Math.sin(trophyProgress * Math.PI) * 0.9,
        podZ - Math.cos(sweepAng) * (camDist * 0.95)
      );
      _camTargetLook.set(podX - 0.2, 2.05, podZ - 0.65);
    } else if (this.phase === 'intro') {
      const sweep = (5.2 - this.introTimer) * 0.32;
      _camTargetPos.set(
        Math.sin(sweep) * (this.decisiveEntranceActive ? 29 : 26),
        this.decisiveEntranceActive ? 12.8 : 13.5,
        Math.cos(sweep) * (this.decisiveEntranceActive ? 31 : 28)
      );
      _camTargetLook.set(0, this.decisiveEntranceActive ? 3.2 : 1.2, this.decisiveEntranceActive ? -4.2 : 0);
    } else if (this.phase === 'goal') {
      _camTargetPos.set(bx * 0.72 + (this.lastTouchTeam === 'home' ? -12 : 12), 6.8, bz + 12.5);
      _camTargetLook.set(this.ballPos.x, 1.2, this.ballPos.z);
    } else if (this.cameraPreset === 'hypermotion') {
      const leadX = THREE.MathUtils.clamp(this.ballVel.x * 0.22, -5.5, 5.5);
      const leadZ = THREE.MathUtils.clamp(this.ballVel.z * 0.16, -3.5, 3.5);
      _camTargetPos.set(bx * 0.72 + leadX, 12.2, bz * 0.56 + 20.5 + leadZ);
      _camTargetLook.set(bx * 0.92 + leadX * 0.7, 0.95, bz * 0.72);
    } else if (this.cameraPreset === 'tv') {
      _camTargetPos.set(bx * 0.65, 25, bz * 0.45 + 37);
      _camTargetLook.set(bx * 0.85, 0.5, bz * 0.65);
    } else if (this.cameraPreset === 'dynamic') {
      _camTargetPos.set(bx * 0.8 - 10, 14.5, bz * 0.6 + 22);
      _camTargetLook.set(bx * 0.95 + 4, 0.8, bz * 0.7);
    } else if (this.cameraPreset === 'tactical') {
      _camTargetPos.set(bx * 0.35, 44, bz * 0.2 + 20);
      _camTargetLook.set(bx * 0.5, 0, bz * 0.3);
    } else {
      // Behind player (End-to-End)
      _camTargetPos.set(active.pos.x - 16, 10.5, active.pos.z * 0.55);
      _camTargetLook.set(active.pos.x + 14, 0.8, active.pos.z * 0.45);
    }

    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camTargetPos.x, 5.2, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camTargetPos.y, 5.2, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camTargetPos.z, 5.2, dt);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, _camTargetLook.x, 6.5, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, _camTargetLook.y, 6.5, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, _camTargetLook.z, 6.5, dt);

    if (this.cameraShake > 0.005) {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 11, dt);
      _v3.set(
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake,
        (Math.random() - 0.5) * this.cameraShake
      );
      this.camera.position.copy(this.currentCamPos).add(_v3);
    } else {
      this.camera.position.copy(this.currentCamPos);
    }
    this.camera.lookAt(this.currentCamLook);
  }

  private emitHud() {
    const halfLength = this.config.halfDurationSeconds;
    const frac = Math.min(1, this.elapsedHalfSeconds / Math.max(1, halfLength));
    const totalMatchMinutes = (this.half === 1 ? 0 : 45) + frac * 45;
    const mins = this.remoteMode ? this.remoteClockMins : Math.floor(totalMatchMinutes);
    const secs = this.remoteMode ? this.remoteClockSecs : Math.floor((totalMatchMinutes - mins) * 60);
    this.updateJumbotronTexture(this.stats.homeGoals, this.stats.awayGoals, mins);
    const active = this.players[this.activeUserIndex];

    const includeHeavyTelemetry =
      this.phase === 'fulltime' || this.phase === 'halftime' || this.phase === 'paused';

    const playerGridsSnapshot: Record<string, number[]> | undefined = includeHeavyTelemetry
      ? Object.fromEntries(
          Object.entries(this.playerHeatmaps).map(([pid, arr]) => [pid, [...arr]])
        )
      : undefined;

    const userTactics = this.userSide === 'home' ? this.homeTactics : this.awayTactics;
    const userMentality = userTactics.mentality;
    this.onHudUpdate({
      homeGoals: this.stats.homeGoals,
      awayGoals: this.stats.awayGoals,
      clockMinutes: mins,
      clockSeconds: secs,
      half: this.half,
      phase: this.phase,
      addedTimeMinutes: this.half === 1 ? this.addedTimeFirstHalf : this.addedTimeSecondHalf,
      extraTime: this.extraTime,
      inMatchAlert: this.inMatchAlert,
      weather: this.weather,
      tacticalInstructions: userTactics.instructions,
      tempo: userTactics.tempo ?? 'balanced',
      width: userTactics.width ?? 'balanced',
      refereeStrictness: this.refereeStrictness,
      refereeName: this.refereeName,
      varReview: this.varReview,
      lastScorerName: this.lastScorerName,
      lastScorerClubId: this.lastScorerClubId,
      lastCelebrationLabel: this.lastCelebrationLabel || undefined,
      shotPower: this.shotPower,
      activePlayerName: active?.data.name ?? '',
      activePlayerNumber: active?.data.number ?? 10,
      activePlayerStamina: Math.round(active?.stamina ?? 100),
      activePlayerSpeedKmh: Math.round((active?.vel.length() ?? 0) * 3.1 * 10) / 10,
      hyperMotionShot: this.hyperMotionShot,
      radarPoints:
        this.phase === 'playing' || this.phase === 'kickoff' || this.phase === 'goal'
          ? [
              ...this.players.map((p, idx) => ({
                x: Math.max(-1, Math.min(1, p.pos.x / PITCH_HALF_X)),
                z: Math.max(-1, Math.min(1, p.pos.z / PITCH_HALF_Z)),
                team: p.team,
                active: idx === this.activeUserIndex,
              })),
              {
                x: Math.max(-1, Math.min(1, this.ballPos.x / PITCH_HALF_X)),
                z: Math.max(-1, Math.min(1, this.ballPos.z / PITCH_HALF_Z)),
                team: 'ball' as const,
              },
            ]
          : undefined,
      homeMentality: userMentality,
      activeChantTitle: this.activeChantTitle,
      activeChantSituation: this.activeChantSituation,
      narratorSpeaking: this.narratorSpeaking,
      aiNarrationEnabled: this.commentaryEngine.isAiNarrationEnabled(),
      aiNarrationError: this.aiNarrationError,
      introSecondsLeft: this.phase === 'intro' ? Math.max(0, Math.ceil(this.introTimer)) : 0,
      introHeld: this.introHold,
      simulationMode: this.simulationMode,
      simSpeed: this.simSpeed,
      subsUsedHome: this.subsUsedHome,
      subsUsedAway: this.subsUsedAway,
      commentaryFeed: this.commentaryFeed,
      playerPerformances: Object.values(this.playerStatsMap),
      stats: {
        ...this.stats,
        addedTimeFirstHalf: this.addedTimeFirstHalf,
        addedTimeSecondHalf: this.addedTimeSecondHalf,
        ...(includeHeavyTelemetry
          ? {
              heatmap: {
                cols: this.heatmapCols,
                rows: this.heatmapRows,
                homeGrid: [...this.homeHeatmap],
                awayGrid: [...this.awayHeatmap],
                playerGrids: playerGridsSnapshot,
              },
              shotsTimeline: this.shotEvents.map((s) => ({ ...s })),
            }
          : {}),
      },
    });
  }

  public dispose() {
    this.disposed = true;
    if (this.goalChantTimer !== null) {
      window.clearTimeout(this.goalChantTimer);
      this.goalChantTimer = null;
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.jumbotronTex?.dispose();
    for (const tex of this.tifoTextures) tex.dispose();
    this.tifoTextures = [];
    audioSynth.onViewportTransition();
    this.commentaryEngine.dispose();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          if (std.map && !std.map.userData?.sharedCached) std.map.dispose();
          if (std.emissiveMap && !std.emissiveMap.userData?.sharedCached) std.emissiveMap.dispose();
          if (std.roughnessMap && !std.roughnessMap.userData?.sharedCached) std.roughnessMap.dispose();
          if (std.bumpMap && !std.bumpMap.userData?.sharedCached) std.bumpMap.dispose();
          if (std.normalMap && !std.normalMap.userData?.sharedCached) std.normalMap.dispose();
          m.dispose();
        });
      }
    });

    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

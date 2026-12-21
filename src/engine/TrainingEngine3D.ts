import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getClubKitColors } from '../data/clubCulture';
import {
  Club,
  CustomStadiumConfig,
  KitChoice,
  LightingPreset,
  SquadPlayer,
  TacticalPlayRoutineId,
  TrainingCameraMode,
  TrainingDrillType,
  TrainingGoalkeeperConfig,
  TrainingShotSettings,
  TrainingTelemetrySnapshot,
  TrainingWallConfig,
} from '../types/football';
import { audioSynth } from './audioSynth';
import { animateArticulatedCharacter, buildPlayerRig, PlayerRig } from './playerMeshBuilder';
import {
  createContactShadowTexture,
  createFootballBumpTexture,
  createFootballTexture,
  createPitchRoughnessTexture,
  createPitchTexture,
  createSkyDomeTexture,
} from './proceduralTextures';

const PITCH_HALF_X = 40;
const PITCH_HALF_Z = 25;
const GOAL_HALF_WIDTH = 4.2;
const GOAL_HEIGHT = 2.65;
const GOAL_DEPTH = 2.3;
const BALL_RADIUS = 0.25;
const PENALTY_SPOT_X = 31.62;

// Pre-allocated math helpers (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export interface TrainingEngineInitConfig {
  homeClub: Club;
  awayClub: Club;
  kicker: SquadPlayer;
  homeKit: KitChoice;
  awayKit: KitChoice;
  drillType: TrainingDrillType;
  routineId: TacticalPlayRoutineId;
  wall: TrainingWallConfig;
  goalkeeper: TrainingGoalkeeperConfig;
  shot: TrainingShotSettings;
  lighting: LightingPreset;
  weather: 'clear' | 'rain';
  customStadium?: CustomStadiumConfig | null;
  ballSpot: { x: number; z: number };
}

interface WallUnit {
  group: THREE.Group;
  rig: PlayerRig | null;
  baseX: number;
  baseZ: number;
  wobble: number;
  jumpOffset: number;
}

interface DrillActor {
  rig: PlayerRig;
  role: 'passer' | 'decoy' | 'runner1' | 'runner2' | 'defender1' | 'defender2' | 'defender3';
  team: 'home' | 'away';
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number;
  gaitPhase: number;
  kickTimer: number;
}

export class TrainingEngine3D {
  private container: HTMLElement;
  private onTelemetry: (snap: TrainingTelemetrySnapshot) => void;
  private onSpotPicked?: (spot: { x: number; z: number }) => void;
  private onAimPicked?: (aim: { aimX: number; aimY: number }) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private orbitControls!: OrbitControls;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyDomeMat: THREE.MeshBasicMaterial | null = null;
  private pitchMat!: THREE.MeshStandardMaterial;
  private pitchMesh!: THREE.Mesh;
  private goalHitPlane!: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Ball & Net
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private ballPos = new THREE.Vector3(21, BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSpin = new THREE.Vector3(0, 0, 0);
  private netMesh!: THREE.Mesh;
  private netBaseZ: Float32Array | null = null;
  private netRipple = 0;

  // Rain
  private rainMesh: THREE.InstancedMesh | null = null;
  private rainDrops: { x: number; y: number; z: number; speed: number }[] = [];

  // Visual Helpers (Aim Target, Trajectory Curve Dots, Tactical Route Arrows)
  private aimReticle!: THREE.Group;
  private trajectoryMesh!: THREE.InstancedMesh;
  private routeDotsMesh!: THREE.InstancedMesh;
  private spotRing!: THREE.Mesh;

  // Characters
  private kickerRig!: PlayerRig;
  private kickerPos = new THREE.Vector3(18, 0, 0);
  private kickerFacing = Math.PI * 0.5;
  private kickerGait = 0;
  private kickerRunTimer = 0;
  private kickerKickTimer = 0;
  private kickerCelebrateTimer = 0;

  private gkRig!: PlayerRig;
  private gkPos = new THREE.Vector3(PITCH_HALF_X - 0.5, 0, 0);
  private gkVel = new THREE.Vector3(0, 0, 0);
  private gkDiveTimer = 0;
  private gkDiveDuration = 0.72;
  private gkDiveDir = 1;
  private gkDiveTargetZ = 0;
  private gkDiveTargetY = 0;
  private gkReactDelay = 0;
  private gkHasCommittedDive = false;
  private gkHasTouchedBall = false;

  private wallUnits: WallUnit[] = [];
  private wallJumpTimer = 0;
  private wallJumpActive = false;

  private drillActors: DrillActor[] = [];
  private routineStep: 'idle' | 'pass_1' | 'pass_2' | 'finish_ready' = 'idle';
  private routineTimer = 0;
  private routinePassTarget: DrillActor | null = null;
  private activeShooterOverride: DrillActor | null = null;

  // Dynamic Settings State
  private homeClub: Club;
  private awayClub: Club;
  private kickerPlayer: SquadPlayer;
  private homeKit: KitChoice;
  private awayKit: KitChoice;
  private drillType: TrainingDrillType;
  private routineId: TacticalPlayRoutineId;
  private wallCfg: TrainingWallConfig;
  private gkCfg: TrainingGoalkeeperConfig;
  private shotCfg: TrainingShotSettings;
  private lighting: LightingPreset;
  private weather: 'clear' | 'rain';
  private customStadium: CustomStadiumConfig | null;
  private ballSpot: { x: number; z: number };

  // Camera & Time
  private cameraMode: TrainingCameraMode = 'taker';
  private slowMo = false;
  private currentCamPos = new THREE.Vector3(12, 3.2, 0);
  private currentCamLook = new THREE.Vector3(PITCH_HALF_X, 1.4, 0);
  private userOrbited = false;

  // Shot Lifecycle & Telemetry
  private shotPhase: 'idle' | 'approach' | 'flight' | 'settled' = 'idle';
  private approachDuration = 0.52;
  private flightElapsed = 0;
  private settleResetTimer = 0;
  private hitPostOnShot = false;
  private wallBlockedOnShot = false;
  private shotOutcomeRecorded = false;
  private telemetry: TrainingTelemetrySnapshot = {
    attempts: 0,
    goals: 0,
    saves: 0,
    posts: 0,
    misses: 0,
    lastOutcome: 'ready',
    lastOutcomeLabel: 'Pronto para bater · Ajuste mira, curva e força',
    lastSpeedKmh: 0,
    lastSpinRpm: 0,
    activeRoutineStep: 'Aguardando comando',
  };

  // Pointer interaction state
  private pointerDownPos = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    init: TrainingEngineInitConfig,
    callbacks: {
      onTelemetry: (snap: TrainingTelemetrySnapshot) => void;
      onSpotPicked?: (spot: { x: number; z: number }) => void;
      onAimPicked?: (aim: { aimX: number; aimY: number }) => void;
    }
  ) {
    this.container = container;
    this.onTelemetry = callbacks.onTelemetry;
    this.onSpotPicked = callbacks.onSpotPicked;
    this.onAimPicked = callbacks.onAimPicked;

    this.homeClub = init.homeClub;
    this.awayClub = init.awayClub;
    this.kickerPlayer = init.kicker;
    this.homeKit = init.homeKit;
    this.awayKit = init.awayKit;
    this.drillType = init.drillType;
    this.routineId = init.routineId;
    this.wallCfg = { ...init.wall };
    this.gkCfg = { ...init.goalkeeper };
    this.shotCfg = { ...init.shot };
    this.lighting = init.lighting;
    this.weather = init.weather;
    this.customStadium = init.customStadium ?? null;
    this.ballSpot = { ...init.ballSpot };

    this.initRendererAndScene();
    this.buildArena();
    this.buildBallAndAimIndicators();
    this.rebuildKicker();
    this.rebuildGoalkeeper();
    this.rebuildWall();
    this.rebuildDrillActors();
    this.applyLighting(this.lighting);
    this.resetDrillPositions();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitTelemetry();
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

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.4, 300);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = !this.isSoftwareGl;
    this.orbitControls.dampingFactor = 0.07;
    this.orbitControls.maxPolarAngle = Math.PI * 0.485;
    this.orbitControls.minDistance = 4;
    this.orbitControls.maxDistance = 58;
    this.orbitControls.enabled = false;
    this.orbitControls.target.set(PITCH_HALF_X - 4, 1.2, 0);
    this.orbitControls.addEventListener('start', () => {
      this.userOrbited = true;
    });

    // 3-point stadium rig
    this.fillLight = new THREE.HemisphereLight(0x8bb8ff, 0x163d22, 0.78);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.15);
    this.keyLight.position.set(22, 42, 24);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 120;
    this.keyLight.shadow.camera.left = -38;
    this.keyLight.shadow.camera.right = 38;
    this.keyLight.shadow.camera.top = 34;
    this.keyLight.shadow.camera.bottom = -34;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.88);
    this.rimLight.position.set(-28, 22, -26);
    this.scene.add(this.rimLight);

    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(this.lighting),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), this.skyDomeMat);
    this.scene.add(sky);
  }

  private buildArena() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Extended surrounding stadium turf & track apron
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 380),
      new THREE.MeshStandardMaterial({ color: 0x0b1610, roughness: 0.95 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.04;
    outer.receiveShadow = !this.isSoftwareGl;
    this.scene.add(outer);

    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(108, 76),
      new THREE.MeshStandardMaterial({ color: 0x123222, roughness: 0.88 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.02;
    apron.receiveShadow = !this.isSoftwareGl;
    this.scene.add(apron);

    const pitchTex = createPitchTexture(maxAniso, this.customStadium);
    const pitchRough = createPitchRoughnessTexture(maxAniso, this.customStadium);
    this.pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughnessMap: pitchRough,
      roughness: this.weather === 'rain' ? 0.44 : 0.88,
      metalness: 0.04,
      envMapIntensity: this.weather === 'rain' ? 1.3 : 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const pitchW = (PITCH_HALF_X * 2) / (1 - (96 * 2) / 2048);
    const pitchH = (PITCH_HALF_Z * 2) / (1 - (80 * 2) / 1360);
    this.pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(pitchW, pitchH), this.pitchMat);
    this.pitchMesh.rotation.x = -Math.PI / 2;
    this.pitchMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.pitchMesh);

    // Build Main Goal at +X = PITCH_HALF_X (Attacking Goal)
    this.netMesh = this.buildGoal(PITCH_HALF_X, -1, this.customStadium?.netColor || '#e2e8f0');

    // Invisible click-plane across Goal Mouth for click-to-aim in 3D!
    this.goalHitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(GOAL_HALF_WIDTH * 2.2, GOAL_HEIGHT * 1.25),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    this.goalHitPlane.rotation.y = -Math.PI / 2;
    this.goalHitPlane.position.set(PITCH_HALF_X, GOAL_HEIGHT * 0.56, 0);
    this.scene.add(this.goalHitPlane);

    // Background Tribunes Behind & Around Training Pitch (creates authentic closed stadium bowl)
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e252b, roughness: 0.85, metalness: 0.08 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.homeClub.colors.primary),
      roughness: 0.5,
      metalness: 0.15,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2b343d, roughness: 0.45, metalness: 0.5 });

    const addStand = (x: number, z: number, rotY: number, len: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      for (let t = 0; t < 3; t++) {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(len, 2.7, 5.2), concreteMat);
        tier.position.set(0, 1.35 + t * 2.3, -t * 4.3);
        tier.receiveShadow = !this.isSoftwareGl;
        g.add(tier);
      }
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 0.4), trimMat);
      ribbon.position.set(0, 3.0, 2.65);
      g.add(ribbon);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 2, 0.42, 12.5), roofMat);
      roof.position.set(0, 11.2, -4.2);
      roof.rotation.x = 0.08;
      g.add(roof);
      this.scene.add(g);
    };

    addStand(0, -PITCH_HALF_Z - 9.5, 0, 96);
    addStand(0, PITCH_HALF_Z + 9.5, Math.PI, 96);
    addStand(PITCH_HALF_X + 10.5, 0, -Math.PI / 2, 62);
    addStand(-PITCH_HALF_X - 10.5, 0, Math.PI / 2, 62);

    // Training Sideline Equipment (Ball Rack & Slalom Poles for authentic Training Center vibe)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    for (let i = 0; i < 5; i++) {
      const poleGroup = new THREE.Group();
      poleGroup.position.set(16 + i * 3.8, 0, -PITCH_HALF_Z - 2.2);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), baseMat);
      base.position.y = 0.04;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.65, 8), poleMat);
      rod.position.y = 0.85;
      poleGroup.add(base, rod);
      this.scene.add(poleGroup);
    }

    // Floodlight Pylons
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.75 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff7e6),
      emissiveIntensity: 3.2,
    });
    const pylons: [number, number][] = [
      [PITCH_HALF_X + 13, -PITCH_HALF_Z - 12],
      [PITCH_HALF_X + 13, PITCH_HALF_Z + 12],
      [-PITCH_HALF_X - 13, -PITCH_HALF_Z - 12],
      [-PITCH_HALF_X - 13, PITCH_HALF_Z + 12],
    ];
    pylons.forEach(([px, pz]) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 28, 10), pylonMat);
      mast.position.set(px, 14, pz);
      this.scene.add(mast);
      const head = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 0.55), pylonMat);
      head.position.set(px, 27.5, pz);
      head.lookAt(0, 0, 0);
      this.scene.add(head);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.0), lampMat);
      panel.position.set(0, 0, 0.3);
      head.add(panel);
    });

    // Instanced Rain Streaks
    const rainGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.3, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const rainCount = 340;
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = this.weather === 'rain';
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 26;
      const rz = (Math.random() - 0.5) * 62;
      this.rainDrops.push({ x: rx, y: ry, z: rz, speed: 26 + Math.random() * 10 });
      _dummy.position.set(rx, ry, rz);
      _dummy.rotation.set(0.06, 0, -0.09);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainMesh);
  }

  private buildGoal(xLine: number, inwardDir: number, netColorHex: string): THREE.Mesh {
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.45 });
    const postR = 0.08;

    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, GOAL_HEIGHT, 12), postMat);
    leftPost.position.set(xLine, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
    leftPost.castShadow = !this.isSoftwareGl;

    const rightPost = leftPost.clone();
    rightPost.position.z = GOAL_HALF_WIDTH;

    const crossbar = new THREE.Mesh(
      new THREE.CylinderGeometry(postR, postR, GOAL_HALF_WIDTH * 2 + postR * 2, 12),
      postMat
    );
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(xLine, GOAL_HEIGHT, 0);
    crossbar.castShadow = !this.isSoftwareGl;
    group.add(leftPost, rightPost, crossbar);

    const backX = xLine - inwardDir * GOAL_DEPTH;
    const backPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, GOAL_HEIGHT, 8), postMat);
    backPostL.position.set(backX, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
    const backPostR = backPostL.clone();
    backPostR.position.z = GOAL_HALF_WIDTH;

    const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, GOAL_HALF_WIDTH * 2, 8), postMat);
    backBar.rotation.x = Math.PI / 2;
    backBar.position.set(backX, GOAL_HEIGHT, 0);

    const sideBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, GOAL_DEPTH, 8), postMat);
    sideBarL.rotation.z = Math.PI / 2;
    sideBarL.position.set(xLine - inwardDir * (GOAL_DEPTH / 2), GOAL_HEIGHT, -GOAL_HALF_WIDTH);
    const sideBarR = sideBarL.clone();
    sideBarR.position.z = GOAL_HALF_WIDTH;
    group.add(backPostL, backPostR, backBar, sideBarL, sideBarR);

    // Net Canvas Texture
    const nCanvas = document.createElement('canvas');
    nCanvas.width = 256;
    nCanvas.height = 256;
    const nCtx = nCanvas.getContext('2d')!;
    nCtx.clearRect(0, 0, 256, 256);
    nCtx.strokeStyle = netColorHex;
    nCtx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 24) {
      nCtx.beginPath();
      nCtx.moveTo(i, 0);
      nCtx.lineTo(i, 256);
      nCtx.stroke();
      nCtx.beginPath();
      nCtx.moveTo(0, i);
      nCtx.lineTo(256, i);
      nCtx.stroke();
    }
    const netTex = new THREE.CanvasTexture(nCanvas);
    netTex.colorSpace = THREE.SRGBColorSpace;
    netTex.wrapS = THREE.RepeatWrapping;
    netTex.wrapT = THREE.RepeatWrapping;
    netTex.repeat.set(6, 3);

    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      roughness: 0.9,
      depthWrite: false,
    });

    const backNetGeo = new THREE.PlaneGeometry(GOAL_HALF_WIDTH * 2, GOAL_HEIGHT, 12, 6);
    this.netBaseZ = new Float32Array(backNetGeo.attributes.position.array.length);
    this.netBaseZ.set(backNetGeo.attributes.position.array);
    const backNet = new THREE.Mesh(backNetGeo, netMat);
    backNet.position.set(backX, GOAL_HEIGHT / 2, 0);
    backNet.rotation.y = Math.PI / 2;
    group.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HALF_WIDTH * 2), netMat);
    topNet.position.set(xLine - inwardDir * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0);
    topNet.rotation.x = Math.PI / 2;
    group.add(topNet);

    const sideNetL = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT), netMat);
    sideNetL.position.set(xLine - inwardDir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
    const sideNetR = sideNetL.clone();
    sideNetR.position.z = GOAL_HALF_WIDTH;
    group.add(sideNetL, sideNetR);

    this.scene.add(group);
    return backNet;
  }

  private buildBallAndAimIndicators() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 26, 20);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: createFootballTexture(maxAniso),
      bumpMap: createFootballBumpTexture(maxAniso),
      bumpScale: 0.015,
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.36,
      clearcoatRoughness: 0.22,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = !this.isSoftwareGl;
    this.scene.add(this.ballMesh);

    const shadowTex = createContactShadowTexture();
    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);

    // Foul / Penalty spot highlight ring on turf
    this.spotRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.48, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.spotRing.rotation.x = -Math.PI / 2;
    this.spotRing.position.y = 0.035;
    this.scene.add(this.spotRing);

    // Goal Aim Reticle (bullseye at target point inside goal)
    this.aimReticle = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.37, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    outerRing.rotation.y = Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 18),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    innerDot.rotation.y = Math.PI / 2;
    this.aimReticle.add(outerRing, innerDot);
    this.scene.add(this.aimReticle);

    // Trajectory Arc Instanced Spheres (24 markers)
    this.trajectoryMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }),
      24
    );
    this.trajectoryMesh.frustumCulled = false;
    this.scene.add(this.trajectoryMesh);

    // Tactical Route Markers on pitch for jogada_tatica (36 spheres)
    this.routeDotsMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }),
      36
    );
    this.routeDotsMesh.frustumCulled = false;
    this.scene.add(this.routeDotsMesh);
  }

  private disposeGroup(obj: THREE.Object3D | null) {
    if (!obj) return;
    this.scene.remove(obj);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.map && !std.map.userData?.sharedCached) std.map.dispose();
          if (std.normalMap && !std.normalMap.userData?.sharedCached) std.normalMap.dispose();
          if (std.roughnessMap && !std.roughnessMap.userData?.sharedCached) std.roughnessMap.dispose();
          if (std.bumpMap && !std.bumpMap.userData?.sharedCached) std.bumpMap.dispose();
          mat.dispose();
        });
      }
    });
  }

  private rebuildKicker() {
    if (this.kickerRig) {
      this.disposeGroup(this.kickerRig.root);
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const colors = getClubKitColors(this.homeClub, this.homeKit);
    this.kickerRig = buildPlayerRig(
      this.kickerPlayer,
      colors,
      shadowTex,
      maxAniso,
      !this.isSoftwareGl,
      { club: this.homeClub, kitChoice: this.homeKit }
    );
    this.scene.add(this.kickerRig.root);
  }

  private rebuildGoalkeeper() {
    if (this.gkRig) {
      this.disposeGroup(this.gkRig.root);
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const awayColors = getClubKitColors(this.awayClub, this.awayKit);
    const heightScale = THREE.MathUtils.clamp((this.gkCfg.heightCm || 186) / 182, 0.93, 1.15);
    const gkPlayer: SquadPlayer = {
      ...this.gkCfg.player,
      position: 'GOL',
      heightScale,
    };
    this.gkRig = buildPlayerRig(
      gkPlayer,
      awayColors,
      shadowTex,
      maxAniso,
      !this.isSoftwareGl,
      { club: this.awayClub, kitChoice: this.awayKit }
    );
    this.scene.add(this.gkRig.root);
  }

  private rebuildWall() {
    for (const u of this.wallUnits) {
      this.disposeGroup(u.group);
    }
    this.wallUnits = [];

    if (this.drillType === 'penalti' || this.wallCfg.count <= 0) return;

    const count = Math.min(6, Math.max(0, Math.round(this.wallCfg.count)));
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const awayColors = getClubKitColors(this.awayClub, this.awayKit);

    // Pick outfield defenders from awayClub squad for realistic faces & jerseys
    const defenders = this.awayClub.squad.filter((p) => p.position !== 'GOL');

    for (let i = 0; i < count; i++) {
      if (this.wallCfg.style === 'jogadores') {
        const defPlayer = defenders[(i + 1) % Math.max(1, defenders.length)] ?? {
          number: i + 2,
          name: `Barreira ${i + 1}`,
          position: 'ZAG' as const,
          rating: 78,
          pace: 72,
          shooting: 55,
          passing: 70,
          skinTone: '#d69d76',
          hairColor: '#181512',
        };
        const rig = buildPlayerRig(
          defPlayer,
          awayColors,
          shadowTex,
          maxAniso,
          !this.isSoftwareGl,
          { club: this.awayClub, kitChoice: this.awayKit }
        );
        this.scene.add(rig.root);
        this.wallUnits.push({
          group: rig.root,
          rig,
          baseX: 28,
          baseZ: 0,
          wobble: 0,
          jumpOffset: 0,
        });
      } else {
        // Composite 3-part Athletic Training Mannequin (base + torso silhouette + head)
        const manGroup = new THREE.Group();
        const baseMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.32, 0.08, 16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.3 })
        );
        baseMesh.position.y = 0.04;

        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(awayColors.primary),
          roughness: 0.35,
          metalness: 0.08,
          clearcoat: 0.45,
        });
        const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.32, 0.14), bodyMat);
        torsoMesh.position.y = 0.88;
        torsoMesh.castShadow = !this.isSoftwareGl;

        const sashMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.47, 0.18, 0.15),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(awayColors.accent), roughness: 0.4 })
        );
        sashMesh.position.y = 1.15;

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), bodyMat);
        headMesh.position.y = 1.72;
        headMesh.castShadow = !this.isSoftwareGl;

        const contact = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.95),
          new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
        );
        contact.rotation.x = -Math.PI / 2;
        contact.position.y = 0.02;

        manGroup.add(contact, baseMesh, torsoMesh, sashMesh, headMesh);
        this.scene.add(manGroup);
        this.wallUnits.push({
          group: manGroup,
          rig: null,
          baseX: 28,
          baseZ: 0,
          wobble: 0,
          jumpOffset: 0,
        });
      }
    }
  }

  private rebuildDrillActors() {
    for (const a of this.drillActors) {
      this.disposeGroup(a.rig.root);
    }
    this.drillActors = [];

    if (this.drillType !== 'jogada_tatica') return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const homeColors = getClubKitColors(this.homeClub, this.homeKit);
    const awayColors = getClubKitColors(this.awayClub, this.awayKit);

    const homePool = this.homeClub.squad.filter((p) => p.position !== 'GOL' && p.name !== this.kickerPlayer.name);
    const awayPool = this.awayClub.squad.filter((p) => p.position !== 'GOL');

    const specs: {
      role: DrillActor['role'];
      team: 'home' | 'away';
    }[] = [
      { role: 'decoy', team: 'home' },
      { role: 'runner1', team: 'home' },
      { role: 'runner2', team: 'home' },
      { role: 'defender1', team: 'away' },
      { role: 'defender2', team: 'away' },
    ];

    specs.forEach((spec, idx) => {
      const pool = spec.team === 'home' ? homePool : awayPool;
      const player = pool[idx % Math.max(1, pool.length)] ?? this.kickerPlayer;
      const club = spec.team === 'home' ? this.homeClub : this.awayClub;
      const colors = spec.team === 'home' ? homeColors : awayColors;
      const rig = buildPlayerRig(player, colors, shadowTex, maxAniso, !this.isSoftwareGl, {
        club,
        kitChoice: spec.team === 'home' ? this.homeKit : this.awayKit,
      });
      this.scene.add(rig.root);
      this.drillActors.push({
        rig,
        role: spec.role,
        team: spec.team,
        startPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(),
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        facing: Math.PI * 0.5,
        gaitPhase: idx * 1.1,
        kickTimer: 0,
      });
    });
  }

  private positionWallUnits() {
    if (this.wallUnits.length === 0) return;

    const goalCenter = _v1.set(PITCH_HALF_X, 0, 0);
    const ballFlat = _v2.set(this.ballSpot.x, 0, this.ballSpot.z);
    const toGoal = goalCenter.sub(ballFlat).normalize();
    const perp = _v3.set(-toGoal.z, 0, toGoal.x); // lateral perpendicular vector

    // Clamp wall distance so it stays outside goal line
    const distToGoal = Math.hypot(PITCH_HALF_X - this.ballSpot.x, -this.ballSpot.z);
    const wallDist = Math.min(Math.max(4.5, distToGoal - 2.2), this.wallCfg.distanceMeters);

    const wallCenterX = this.ballSpot.x + toGoal.x * wallDist + perp.x * this.wallCfg.lateralOffset;
    const wallCenterZ = this.ballSpot.z + toGoal.z * wallDist + perp.z * this.wallCfg.lateralOffset;
    const faceAngle = Math.atan2(-toGoal.x, -toGoal.z);
    const spacing = 0.62;
    const n = this.wallUnits.length;

    for (let i = 0; i < n; i++) {
      const u = this.wallUnits[i];
      const slotOffset = (i - (n - 1) / 2) * spacing;
      u.baseX = wallCenterX + perp.x * slotOffset;
      u.baseZ = wallCenterZ + perp.z * slotOffset;
      u.wobble = 0;
      u.jumpOffset = 0;
      u.group.position.set(u.baseX, 0, u.baseZ);
      u.group.rotation.y = faceAngle;
    }
  }

  private configureDrillStartSpot() {
    if (this.drillType === 'penalti') {
      this.ballSpot = { x: PENALTY_SPOT_X, z: 0 };
    } else if (this.drillType === 'jogada_tatica') {
      if (this.routineId === 'escanteio_curto' || this.routineId === 'escanteio_1_pau') {
        this.ballSpot = { x: PITCH_HALF_X - 0.55, z: -PITCH_HALF_Z + 0.55 };
      } else if (this.routineId === 'falta_ensaiada') {
        this.ballSpot = { x: 22.5, z: 5.5 };
      } else if (this.routineId === 'tabela_curva') {
        this.ballSpot = { x: 18.5, z: -4.0 };
      } else {
        // ponte_aerea
        this.ballSpot = { x: 15.0, z: -13.5 };
      }
    }
  }

  private positionDrillActorsForRoutine() {
    if (this.drillType !== 'jogada_tatica') return;

    const getActor = (role: DrillActor['role']) => this.drillActors.find((a) => a.role === role);
    const decoy = getActor('decoy');
    const runner1 = getActor('runner1');
    const runner2 = getActor('runner2');
    const def1 = getActor('defender1');
    const def2 = getActor('defender2');

    const bx = this.ballSpot.x;
    const bz = this.ballSpot.z;

    if (this.routineId === 'falta_ensaiada') {
      if (decoy) {
        decoy.startPos.set(bx - 1.5, 0, bz - 1.4);
        decoy.targetPos.set(bx + 7.5, 0, bz - 5.2);
      }
      if (runner1) {
        runner1.startPos.set(bx - 0.6, 0, bz - 4.4);
        runner1.targetPos.set(bx + 4.8, 0, bz - 4.8);
      }
      if (runner2) {
        runner2.startPos.set(27.5, 0, -5.8);
        runner2.targetPos.set(34.5, 0, -2.5);
      }
      if (def1) {
        def1.startPos.set(30.5, 0, -5.2);
        def1.targetPos.set(32.5, 0, -4.0);
      }
      if (def2) {
        def2.startPos.set(33.0, 0, 2.5);
        def2.targetPos.set(35.0, 0, 1.5);
      }
    } else if (this.routineId === 'escanteio_curto') {
      if (decoy) {
        decoy.startPos.set(PITCH_HALF_X - 4.5, 0, -PITCH_HALF_Z + 5.8);
        decoy.targetPos.set(PITCH_HALF_X - 7.5, 0, -PITCH_HALF_Z + 8.8);
      }
      if (runner1) {
        runner1.startPos.set(31.0, 0, 3.0);
        runner1.targetPos.set(35.8, 0, 2.8);
      }
      if (runner2) {
        runner2.startPos.set(30.0, 0, -2.5);
        runner2.targetPos.set(34.6, 0, -1.6);
      }
      if (def1) {
        def1.startPos.set(35.2, 0, -2.8);
        def1.targetPos.set(36.2, 0, -1.8);
      }
      if (def2) {
        def2.startPos.set(34.8, 0, 2.2);
        def2.targetPos.set(36.0, 0, 2.4);
      }
    } else if (this.routineId === 'escanteio_1_pau') {
      if (decoy) {
        decoy.startPos.set(33.5, 0, -5.8);
        decoy.targetPos.set(36.8, 0, -3.2);
      }
      if (runner1) {
        runner1.startPos.set(30.2, 0, -1.5);
        runner1.targetPos.set(35.8, 0, -2.4);
      }
      if (runner2) {
        runner2.startPos.set(29.8, 0, 4.2);
        runner2.targetPos.set(35.2, 0, 2.2);
      }
      if (def1) {
        def1.startPos.set(35.5, 0, -3.4);
        def1.targetPos.set(36.5, 0, -2.8);
      }
      if (def2) {
        def2.startPos.set(35.0, 0, 1.5);
        def2.targetPos.set(36.2, 0, 1.6);
      }
    } else if (this.routineId === 'tabela_curva') {
      if (decoy) {
        decoy.startPos.set(bx + 7.2, 0, bz + 2.8);
        decoy.targetPos.set(bx + 9.2, 0, bz + 1.2);
      }
      if (runner1) {
        runner1.startPos.set(24.0, 0, 3.8);
        runner1.targetPos.set(31.8, 0, 0.8);
      }
      if (runner2) {
        runner2.startPos.set(22.5, 0, -8.5);
        runner2.targetPos.set(32.5, 0, -3.5);
      }
      if (def1) {
        def1.startPos.set(29.5, 0, -2.5);
        def1.targetPos.set(31.2, 0, -1.2);
      }
      if (def2) {
        def2.startPos.set(29.0, 0, 3.8);
        def2.targetPos.set(31.6, 0, 2.8);
      }
    } else {
      // ponte_aerea
      if (decoy) {
        decoy.startPos.set(bx + 8.0, 0, bz + 5.5);
        decoy.targetPos.set(bx + 12.0, 0, bz + 7.5);
      }
      if (runner1) {
        runner1.startPos.set(26.5, 0, 2.5);
        runner1.targetPos.set(34.2, 0, 1.4);
      }
      if (runner2) {
        runner2.startPos.set(25.5, 0, 7.5);
        runner2.targetPos.set(33.5, 0, 3.6);
      }
      if (def1) {
        def1.startPos.set(32.5, 0, 0.2);
        def1.targetPos.set(34.5, 0, 0.8);
      }
      if (def2) {
        def2.startPos.set(32.0, 0, 4.5);
        def2.targetPos.set(34.0, 0, 3.8);
      }
    }

    for (const a of this.drillActors) {
      a.pos.copy(a.startPos);
      a.vel.set(0, 0, 0);
      a.kickTimer = 0;
      a.facing = Math.atan2(PITCH_HALF_X - a.pos.x, -a.pos.z);
      a.rig.root.position.copy(a.pos);
      a.rig.root.rotation.y = a.facing;
    }

    this.updateRouteIndicators();
  }

  private updateRouteIndicators() {
    if (this.drillType !== 'jogada_tatica') {
      this.routeDotsMesh.visible = false;
      return;
    }
    this.routeDotsMesh.visible = true;
    const attackers = this.drillActors.filter((a) => a.team === 'home');
    let idx = 0;
    attackers.forEach((a) => {
      for (let s = 1; s <= 10 && idx < 36; s++) {
        const t = s / 10;
        const px = THREE.MathUtils.lerp(a.startPos.x, a.targetPos.x, t);
        const curveBend = Math.sin(t * Math.PI) * (a.role === 'runner1' ? -1.4 : 1.1);
        const pz = THREE.MathUtils.lerp(a.startPos.z, a.targetPos.z, t) + curveBend;
        _dummy.position.set(px, 0.05, pz);
        _dummy.rotation.set(0, 0, 0);
        const scale = 0.75 + 0.35 * t;
        _dummy.scale.set(scale, 1, scale);
        _dummy.updateMatrix();
        this.routeDotsMesh.setMatrixAt(idx, _dummy.matrix);
        idx++;
      }
    });
    for (; idx < 36; idx++) {
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.routeDotsMesh.setMatrixAt(idx, _dummy.matrix);
    }
    this.routeDotsMesh.instanceMatrix.needsUpdate = true;
  }

  public resetDrillPositions() {
    this.configureDrillStartSpot();

    this.ballPos.set(this.ballSpot.x, BALL_RADIUS, this.ballSpot.z);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);

    this.spotRing.position.set(this.ballSpot.x, 0.035, this.ballSpot.z);
    this.spotRing.visible = this.drillType !== 'penalti';

    // Kicker stance angled behind the ball
    const dx = PITCH_HALF_X - this.ballSpot.x;
    const dz = -this.ballSpot.z;
    const dist = Math.max(1, Math.hypot(dx, dz));
    const ux = dx / dist;
    const uz = dz / dist;
    const isLefty = this.kickerPlayer.preferredFoot === 'Esquerdo';
    const sideAngle = isLefty ? 0.38 : -0.38;
    const rx = ux * Math.cos(sideAngle) - uz * Math.sin(sideAngle);
    const rz = ux * Math.sin(sideAngle) + uz * Math.cos(sideAngle);
    const standDist = this.drillType === 'penalti' ? 3.2 : 2.9;

    this.kickerPos.set(this.ballSpot.x - rx * standDist, 0, this.ballSpot.z - rz * standDist);
    this.kickerFacing = Math.atan2(dx, dz);
    this.kickerRig.root.position.copy(this.kickerPos);
    this.kickerRig.root.rotation.y = this.kickerFacing;
    this.kickerRunTimer = 0;
    this.kickerKickTimer = 0;
    this.kickerCelebrateTimer = 0;

    // Reset Goalkeeper position according to Positioning & Bias & Style
    const styleFwd = this.gkCfg.style === 'goleiro_linha' ? 1.85 : this.gkCfg.style === 'catador_cantos' ? 0.65 : 0.45;
    let gkBiasZ = 0;
    if (this.gkCfg.diveBias === 'esquerda') gkBiasZ = -0.65;
    else if (this.gkCfg.diveBias === 'direita') gkBiasZ = 0.65;

    // Position smartly against free-kick wall side
    if (this.drillType === 'falta' && this.wallCfg.count > 0 && this.gkCfg.diveBias === 'auto') {
      const wallSide = Math.sign(this.ballSpot.z) || 1;
      const posAccuracy = (this.gkCfg.positioning - 40) / 60;
      gkBiasZ = -wallSide * (0.65 + 0.55 * posAccuracy);
    }

    this.gkPos.set(PITCH_HALF_X - styleFwd, 0, THREE.MathUtils.clamp(gkBiasZ, -2.5, 2.5));
    this.gkVel.set(0, 0, 0);
    this.gkDiveTimer = 0;
    this.gkHasCommittedDive = false;
    this.gkHasTouchedBall = false;
    this.gkRig.root.position.copy(this.gkPos);
    this.gkRig.root.rotation.y = Math.atan2(this.ballSpot.x - this.gkPos.x, this.ballSpot.z - this.gkPos.z);

    this.positionWallUnits();
    this.positionDrillActorsForRoutine();
    this.wallJumpTimer = 0;
    this.wallJumpActive = false;

    this.routineStep = 'idle';
    this.routineTimer = 0;
    this.routinePassTarget = null;
    this.activeShooterOverride = null;

    this.shotPhase = 'idle';
    this.flightElapsed = 0;
    this.settleResetTimer = 0;
    this.hitPostOnShot = false;
    this.wallBlockedOnShot = false;
    this.shotOutcomeRecorded = false;
    this.userOrbited = false;

    this.updateAimAndTrajectory();
    this.telemetry.lastOutcome = 'ready';
    this.telemetry.activeRoutineStep =
      this.drillType === 'jogada_tatica'
        ? 'Pronto · Clique em Executar Jogada [J] ou chute direto [Espaço]'
        : 'Pronto para bater';
    this.emitTelemetry();
  }

  private computeLaunchVelocity(target: THREE.Vector3, outVel: THREE.Vector3, outSpin: THREE.Vector3) {
    const startX = this.ballPos.x;
    const startY = this.ballPos.y;
    const startZ = this.ballPos.z;

    const dx = target.x - startX;
    const dy = target.y - startY;
    const dz = target.z - startZ;
    const horizDist = Math.max(2, Math.hypot(dx, dz));

    const powerNorm = THREE.MathUtils.clamp(this.shotCfg.power / 100, 0.25, 1.0);
    const technique = this.shotCfg.technique;

    let baseSpeed = THREE.MathUtils.lerp(18.5, 34.5, powerNorm);
    if (technique === 'bomba') baseSpeed *= 1.15;
    else if (technique === 'cavadinha') baseSpeed *= 0.68;
    else if (technique === 'colocado') baseSpeed *= 0.94;

    // Estimate time of flight
    const tFlight = THREE.MathUtils.clamp(horizDist / baseSpeed, 0.32, 1.65);
    const g = 14.2;

    let vy = (dy + 0.5 * g * tFlight * tFlight) / tFlight;
    if (technique === 'cavadinha') {
      vy += 4.2;
    }

    // Curl lateral acceleration compensation so aimed target includes Magnus arc!
    const curlNorm = THREE.MathUtils.clamp(this.shotCfg.curl / 100, -1, 1);
    const techCurlMult = technique === 'trivela' ? 1.32 : technique === 'colocado' ? 1.18 : technique === 'bomba' ? 0.55 : 0.4;
    const magnusAccel = curlNorm * techCurlMult * 11.5;

    // Direction perpendicular to shot horizontal ray (in XZ plane)
    const dirX = dx / horizDist;
    const dirZ = dz / horizDist;
    const sideX = -dirZ;
    const sideZ = dirX;

    // Initial lateral velocity offset: -0.5 * a_magnus * tFlight bends back onto target!
    const vForward = horizDist / tFlight;
    const vLateral = -0.42 * magnusAccel * tFlight;

    outVel.set(
      dirX * vForward + sideX * vLateral,
      vy,
      dirZ * vForward + sideZ * vLateral
    );
    outSpin.set(0, curlNorm * techCurlMult * 18, magnusAccel);
  }

  private updateAimAndTrajectory() {
    const targetZ = THREE.MathUtils.clamp(this.shotCfg.aimX * (GOAL_HALF_WIDTH - 0.18), -GOAL_HALF_WIDTH - 0.4, GOAL_HALF_WIDTH + 0.4);
    const targetY = THREE.MathUtils.clamp(0.28 + this.shotCfg.aimY * (GOAL_HEIGHT - 0.34), 0.25, GOAL_HEIGHT + 0.4);

    this.aimReticle.position.set(PITCH_HALF_X - 0.06, targetY, targetZ);
    const showAim = this.shotPhase === 'idle' && this.routineStep === 'idle';
    this.aimReticle.visible = showAim;
    this.trajectoryMesh.visible = showAim;

    if (!showAim) return;

    const targetVec = _v1.set(PITCH_HALF_X, targetY, targetZ);
    this.computeLaunchVelocity(targetVec, _v2, _v3);

    const g = 14.2;
    const magnusAccel = _v3.z;
    const horizLen = Math.max(1, Math.hypot(_v2.x, _v2.z));
    const sideX = -_v2.z / horizLen;
    const sideZ = _v2.x / horizLen;

    const totalT = Math.min(1.5, Math.hypot(PITCH_HALF_X - this.ballPos.x, targetZ - this.ballPos.z) / Math.max(10, horizLen));

    for (let i = 0; i < 24; i++) {
      const t = ((i + 1) / 24) * totalT;
      const damp = Math.exp(-0.22 * t);
      const px = this.ballPos.x + _v2.x * t * (0.92 + 0.08 * damp) + 0.5 * sideX * magnusAccel * t * t;
      const pz = this.ballPos.z + _v2.z * t * (0.92 + 0.08 * damp) + 0.5 * sideZ * magnusAccel * t * t;
      const py = this.ballPos.y + _v2.y * t - 0.5 * g * t * t;

      if (py < 0.05 || px > PITCH_HALF_X + 0.5) {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.set(0, 0, 0);
      } else {
        _dummy.position.set(px, py, pz);
        const s = 1.0 - (i / 24) * 0.45;
        _dummy.scale.set(s, s, s);
      }
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      this.trajectoryMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.trajectoryMesh.instanceMatrix.needsUpdate = true;
  }

  public triggerShot() {
    if (this.shotPhase === 'approach' || this.shotPhase === 'flight') return;
    if (this.shotPhase === 'settled') {
      this.resetDrillPositions();
    }

    this.shotPhase = 'approach';
    this.kickerRunTimer = this.approachDuration;
    this.kickerKickTimer = 0;
    this.shotOutcomeRecorded = false;
    this.hitPostOnShot = false;
    this.wallBlockedOnShot = false;
    this.telemetry.lastOutcome = 'ball_in_flight';
    this.telemetry.lastOutcomeLabel = 'Na marca da batida...';
    this.updateAimAndTrajectory();
    this.emitTelemetry();
  }

  public triggerTacticalRoutine() {
    if (this.drillType !== 'jogada_tatica') {
      this.triggerShot();
      return;
    }
    if (this.routineStep !== 'idle' || this.shotPhase !== 'idle') {
      this.resetDrillPositions();
    }

    this.routineStep = 'pass_1';
    this.routineTimer = 0;
    this.kickerKickTimer = 0.45;

    const getActor = (role: DrillActor['role']) => this.drillActors.find((a) => a.role === role) ?? null;
    const decoy = getActor('decoy');
    const runner1 = getActor('runner1');
    const runner2 = getActor('runner2');

    if (this.routineId === 'falta_ensaiada') {
      this.routinePassTarget = runner1 ?? runner2;
      this.telemetry.activeRoutineStep = '1/2 · Falsa corrida + passe na entrada da área';
      if (runner1) {
        this.ballVel.set(
          (runner1.targetPos.x - this.ballPos.x) * 1.45,
          1.2,
          (runner1.targetPos.z - this.ballPos.z) * 1.45
        );
      }
    } else if (this.routineId === 'escanteio_curto') {
      this.routinePassTarget = decoy ?? runner1;
      this.telemetry.activeRoutineStep = '1/2 · Escanteio curto tocado na ponta da área';
      if (this.routinePassTarget) {
        this.ballVel.set(
          (this.routinePassTarget.startPos.x - this.ballPos.x) * 1.6,
          1.4,
          (this.routinePassTarget.startPos.z - this.ballPos.z) * 1.6
        );
      }
    } else if (this.routineId === 'escanteio_1_pau') {
      this.routinePassTarget = runner1;
      this.telemetry.activeRoutineStep = 'Cruzamento fechado no 1º pau — aperte CHUTAR!';
      if (runner1) {
        this.ballVel.set(
          (runner1.targetPos.x - this.ballPos.x) * 0.92,
          7.6,
          (runner1.targetPos.z - this.ballPos.z) * 0.92
        );
      }
    } else if (this.routineId === 'tabela_curva') {
      this.routinePassTarget = decoy;
      this.telemetry.activeRoutineStep = '1/2 · Passe no pivô para devolução em profundidade';
      if (decoy) {
        this.ballVel.set(
          (decoy.startPos.x - this.ballPos.x) * 1.75,
          0.9,
          (decoy.startPos.z - this.ballPos.z) * 1.75
        );
      }
    } else {
      // ponte_aerea
      this.routinePassTarget = runner1;
      this.telemetry.activeRoutineStep = 'Lançamento diagonal na área — aperte CHUTAR!';
      if (runner1) {
        this.ballVel.set(
          (runner1.targetPos.x - this.ballPos.x) * 0.85,
          8.4,
          (runner1.targetPos.z - this.ballPos.z) * 0.85
        );
      }
    }

    audioSynth.playKick(0.65);
    this.emitTelemetry();
  }

  private launchBallOnShot() {
    const targetZ = this.shotCfg.aimX * (GOAL_HALF_WIDTH - 0.16);
    const targetY = 0.25 + this.shotCfg.aimY * (GOAL_HEIGHT - 0.3);
    const targetVec = _v1.set(PITCH_HALF_X, targetY, targetZ);

    this.computeLaunchVelocity(targetVec, this.ballVel, this.ballSpin);

    // Slight authentic human composure variance based on technique/power
    const powerFactor = (this.shotCfg.power - 50) / 50;
    const jitter = this.shotCfg.technique === 'bomba' && powerFactor > 0.7 ? 0.55 : 0.18;
    this.ballVel.y += (Math.random() - 0.5) * jitter;
    this.ballVel.z += (Math.random() - 0.5) * jitter;

    const speedMs = this.ballVel.length();
    this.telemetry.attempts += 1;
    this.telemetry.lastSpeedKmh = Math.round(speedMs * 3.6);
    this.telemetry.lastSpinRpm = Math.round(Math.abs(this.shotCfg.curl) * 8.4 + 120);
    this.telemetry.lastOutcome = 'ball_in_flight';
    this.telemetry.lastOutcomeLabel = `${this.telemetry.lastSpeedKmh} km/h · Bola no ar!`;

    this.shotPhase = 'flight';
    this.flightElapsed = 0;
    this.kickerKickTimer = 0.44;
    audioSynth.playKick(THREE.MathUtils.clamp(this.shotCfg.power / 100, 0.5, 1));

    // Trigger wall jump if configured
    if (this.wallCfg.jumpOnShot && this.wallUnits.length > 0) {
      this.wallJumpActive = true;
      this.wallJumpTimer = 0.12 + Math.random() * 0.08;
    }

    // Prepare Goalkeeper Reaction Delay from Reflexes (30 -> 0.34s delay, 99 -> 0.06s delay)
    const reflexNorm = THREE.MathUtils.clamp((this.gkCfg.reflexes - 30) / 69, 0, 1);
    this.gkReactDelay = THREE.MathUtils.lerp(0.32, 0.065, reflexNorm);
    this.gkHasCommittedDive = false;
    this.gkHasTouchedBall = false;

    this.emitTelemetry();
  }

  private commitGoalkeeperDive() {
    this.gkHasCommittedDive = true;

    // Predict where the ball reaches X = gkPos.x
    const dx = Math.max(0.5, this.gkPos.x - this.ballPos.x);
    const vx = Math.max(6, this.ballVel.x);
    const tArrive = THREE.MathUtils.clamp(dx / vx, 0.08, 1.3);

    const magnusAccel = this.ballSpin.z;
    const hLen = Math.max(1, Math.hypot(this.ballVel.x, this.ballVel.z));
    const sideZ = this.ballVel.x / hLen;

    const predZ = this.ballPos.z + this.ballVel.z * tArrive + 0.5 * sideZ * magnusAccel * tArrive * tArrive;
    const predY = Math.max(0.25, this.ballPos.y + this.ballVel.y * tArrive - 0.5 * 14.2 * tArrive * tArrive);

    // Apply dive bias if user forced a corner!
    let targetZ = predZ;
    if (this.gkCfg.diveBias === 'esquerda') {
      targetZ = -GOAL_HALF_WIDTH * 0.72;
    } else if (this.gkCfg.diveBias === 'direita') {
      targetZ = GOAL_HALF_WIDTH * 0.72;
    } else if (this.gkCfg.diveBias === 'centro') {
      targetZ = 0;
    } else {
      // Auto AI dive read: reflexes + positioning error
      const readError = THREE.MathUtils.lerp(1.45, 0.22, (this.gkCfg.reflexes - 30) / 69);
      targetZ += (Math.random() - 0.5) * readError;
      if (this.gkCfg.style === 'catador_cantos') {
        targetZ *= 1.12;
      }
    }

    const reachNorm = THREE.MathUtils.clamp((this.gkCfg.reach - 30) / 69, 0, 1);
    const maxDiveSpan = THREE.MathUtils.lerp(1.7, 3.85, reachNorm) * (this.gkCfg.heightCm / 184);
    const deltaZ = THREE.MathUtils.clamp(targetZ - this.gkPos.z, -maxDiveSpan, maxDiveSpan);

    this.gkDiveTargetZ = THREE.MathUtils.clamp(this.gkPos.z + deltaZ, -GOAL_HALF_WIDTH + 0.35, GOAL_HALF_WIDTH - 0.35);
    this.gkDiveTargetY = THREE.MathUtils.clamp(predY, 0.2, GOAL_HEIGHT * 0.92);
    this.gkDiveDir = deltaZ >= 0 ? -1 : 1;
    this.gkDiveDuration = Math.max(0.42, Math.min(0.85, tArrive + 0.14));
    this.gkDiveTimer = this.gkDiveDuration;
  }

  private stepBallPhysics(dt: number) {
    if (this.shotPhase !== 'flight' && this.routineStep === 'idle') return;

    this.flightElapsed += dt;

    // Gravity & Magnus Curl
    const g = 14.2;
    const hLen = Math.max(1, Math.hypot(this.ballVel.x, this.ballVel.z));
    const sideX = -this.ballVel.z / hLen;
    const sideZ = this.ballVel.x / hLen;

    if (this.shotPhase === 'flight') {
      this.ballVel.x += sideX * this.ballSpin.z * dt;
      this.ballVel.z += sideZ * this.ballSpin.z * dt;
    }
    this.ballVel.y -= g * dt;

    // Air drag (slightly heavier in rain)
    const drag = this.weather === 'rain' ? 0.28 : 0.22;
    this.ballVel.multiplyScalar(Math.max(0.8, 1 - drag * dt));

    this.ballPos.addScaledVector(this.ballVel, dt);

    // Ball spin rotation visual
    this.ballMesh.rotation.z -= this.ballVel.x * dt * 2.2;
    this.ballMesh.rotation.x += this.ballVel.z * dt * 2.2;
    this.ballMesh.rotation.y += this.ballSpin.y * dt * 0.45;

    // Ground bounce
    if (this.ballPos.y < BALL_RADIUS) {
      this.ballPos.y = BALL_RADIUS;
      if (Math.abs(this.ballVel.y) > 1.2) {
        this.ballVel.y = -this.ballVel.y * (this.weather === 'rain' ? 0.56 : 0.64);
        this.ballVel.x *= this.weather === 'rain' ? 0.94 : 0.85;
        this.ballVel.z *= this.weather === 'rain' ? 0.94 : 0.85;
      } else {
        this.ballVel.y = 0;
        this.ballVel.x *= 0.96;
        this.ballVel.z *= 0.96;
      }
    }

    // Wall Collision Check
    if (this.shotPhase === 'flight' && !this.wallBlockedOnShot && this.wallUnits.length > 0) {
      for (const w of this.wallUnits) {
        const dx = this.ballPos.x - w.baseX;
        const dz = this.ballPos.z - w.baseZ;
        const distXZ = Math.hypot(dx, dz);
        const wallTop = 1.78 + w.jumpOffset;
        if (distXZ < 0.48 && this.ballPos.y <= wallTop) {
          this.wallBlockedOnShot = true;
          w.wobble = 1.0;
          this.ballVel.x = -Math.abs(this.ballVel.x) * 0.45 + (Math.random() - 0.5) * 2.5;
          this.ballVel.y = Math.max(2.2, Math.abs(this.ballVel.y) * 0.5);
          this.ballVel.z += (Math.random() - 0.5) * 4.5;
          this.ballSpin.set(0, 0, 0);
          audioSynth.playKick(0.8);
          if (!this.shotOutcomeRecorded) {
            this.shotOutcomeRecorded = true;
            this.telemetry.misses += 1;
            this.telemetry.lastOutcome = 'wall_blocked';
            this.telemetry.lastOutcomeLabel = 'Bateu na barreira! Ajuste a curva ou altura.';
            this.emitTelemetry();
          }
          break;
        }
      }
    }

    // Goalkeeper Reaction & Save Collision
    if (this.shotPhase === 'flight' && !this.gkHasTouchedBall && !this.shotOutcomeRecorded) {
      if (!this.gkHasCommittedDive && this.flightElapsed >= this.gkReactDelay && this.ballVel.x > 3) {
        this.commitGoalkeeperDive();
      }

      if (this.gkHasCommittedDive) {
        const reachBoost = (this.gkCfg.reach - 50) / 110;
        const gloveRadius = 0.72 + Math.max(-0.15, reachBoost) * 0.34;
        const bodyH = 1.65 * (this.gkCfg.heightCm / 184);
        const gkCenterY = this.gkPos.y + bodyH * 0.55;
        const dGk = Math.hypot(
          this.ballPos.x - this.gkPos.x,
          (this.ballPos.y - gkCenterY) * 0.85,
          this.ballPos.z - this.gkPos.z
        );

        if (dGk < gloveRadius && this.ballPos.x >= this.gkPos.x - 0.75 && this.ballPos.x <= PITCH_HALF_X + 0.1) {
          this.gkHasTouchedBall = true;
          this.shotOutcomeRecorded = true;
          this.ballVel.x = -Math.abs(this.ballVel.x) * 0.42;
          this.ballVel.y = Math.max(2.6, Math.abs(this.ballVel.y) * 0.55);
          this.ballVel.z += (this.ballPos.z >= this.gkPos.z ? 1 : -1) * 6.5;
          this.ballSpin.set(0, 0, 0);
          this.telemetry.saves += 1;
          this.telemetry.lastOutcome = 'saved';
          this.telemetry.lastOutcomeLabel = `Defesaça de ${this.gkCfg.player.name}!`;
          audioSynth.playKick(0.9);
          this.emitTelemetry();
        }
      }
    }

    // Goalpost & Crossbar Collision
    if (
      this.shotPhase === 'flight' &&
      !this.hitPostOnShot &&
      Math.abs(this.ballPos.x - PITCH_HALF_X) < 0.36
    ) {
      const hitLeftPost = Math.abs(this.ballPos.z + GOAL_HALF_WIDTH) < 0.34 && this.ballPos.y <= GOAL_HEIGHT + 0.25;
      const hitRightPost = Math.abs(this.ballPos.z - GOAL_HALF_WIDTH) < 0.34 && this.ballPos.y <= GOAL_HEIGHT + 0.25;
      const hitCrossbar =
        Math.abs(this.ballPos.y - GOAL_HEIGHT) < 0.32 && Math.abs(this.ballPos.z) <= GOAL_HALF_WIDTH + 0.25;

      if (hitLeftPost || hitRightPost || hitCrossbar) {
        this.hitPostOnShot = true;
        this.ballVel.x = -Math.abs(this.ballVel.x) * 0.58;
        this.ballVel.y = hitCrossbar ? 3.2 : this.ballVel.y * 0.6;
        this.ballVel.z += (Math.random() - 0.5) * 4.0;
        this.ballSpin.set(0, 0, 0);
        audioSynth.playPostClang();
        if (!this.shotOutcomeRecorded) {
          this.shotOutcomeRecorded = true;
          this.telemetry.posts += 1;
          this.telemetry.lastOutcome = 'post';
          this.telemetry.lastOutcomeLabel = hitCrossbar ? 'NO TRAVESSÃO! Quase golaço!' : 'NA TRAVE!';
          this.emitTelemetry();
        }
      }
    }

    // Goal Detection
    if (
      this.shotPhase === 'flight' &&
      this.ballPos.x >= PITCH_HALF_X + BALL_RADIUS * 0.4 &&
      this.ballPos.x <= PITCH_HALF_X + GOAL_DEPTH + 0.5 &&
      Math.abs(this.ballPos.z) < GOAL_HALF_WIDTH - 0.14 &&
      this.ballPos.y < GOAL_HEIGHT - 0.08
    ) {
      if (!this.shotOutcomeRecorded) {
        this.shotOutcomeRecorded = true;
        this.telemetry.goals += 1;
        this.telemetry.lastOutcome = 'goal';
        const isTopCorner = this.ballPos.y >= GOAL_HEIGHT * 0.66 && Math.abs(this.ballPos.z) >= GOAL_HALF_WIDTH * 0.55;
        this.telemetry.lastOutcomeLabel = isTopCorner
          ? `GOLAÇO NO ÂNGULO! ${this.telemetry.lastSpeedKmh} km/h`
          : `GOLAÇO DE ${this.kickerPlayer.name.toUpperCase()}! (${this.telemetry.lastSpeedKmh} km/h)`;
        this.netRipple = 1.0;
        this.kickerCelebrateTimer = 2.0;
        audioSynth.playGoalRoar();
        this.emitTelemetry();
      }
      // Keep ball trapped nicely inside the net
      if (this.ballPos.x > PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS) {
        this.ballPos.x = PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS;
        this.ballVel.x *= -0.18;
        this.ballVel.z *= 0.4;
      }
      if (Math.abs(this.ballPos.z) > GOAL_HALF_WIDTH - BALL_RADIUS) {
        this.ballPos.z = Math.sign(this.ballPos.z) * (GOAL_HALF_WIDTH - BALL_RADIUS);
        this.ballVel.z *= -0.25;
      }
    }

    // Out of bounds / Settle check
    if (
      this.shotPhase === 'flight' &&
      (this.ballPos.x > PITCH_HALF_X + GOAL_DEPTH + 2.5 ||
        Math.abs(this.ballPos.z) > PITCH_HALF_Z ||
        this.flightElapsed > 3.2 ||
        (this.flightElapsed > 0.7 && this.ballVel.length() < 1.25 && this.ballPos.y <= BALL_RADIUS + 0.08))
    ) {
      if (!this.shotOutcomeRecorded) {
        this.shotOutcomeRecorded = true;
        this.telemetry.misses += 1;
        this.telemetry.lastOutcome = 'miss';
        this.telemetry.lastOutcomeLabel =
          this.ballPos.y > GOAL_HEIGHT ? 'Por cima do travessão!' : 'Pra fora! Ajuste o ângulo.';
        this.emitTelemetry();
      }
      this.shotPhase = 'settled';
      this.settleResetTimer = 1.9;
    }

    this.ballMesh.position.copy(this.ballPos);
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    const heightScale = THREE.MathUtils.clamp(1 - this.ballPos.y * 0.08, 0.45, 1.0);
    this.ballShadow.scale.set(heightScale, heightScale, 1);
  }

  private stepTacticalRoutine(dt: number) {
    if (this.drillType !== 'jogada_tatica' || this.routineStep === 'idle') return;

    this.routineTimer += dt;
    const progress = THREE.MathUtils.clamp(this.routineTimer / 1.35, 0, 1);

    for (const a of this.drillActors) {
      if (a.kickTimer > 0) a.kickTimer = Math.max(0, a.kickTimer - dt);
      const curveBend =
        a.team === 'home' ? Math.sin(progress * Math.PI) * (a.role === 'runner1' ? -1.4 : 1.1) : 0;
      const desiredX = THREE.MathUtils.lerp(a.startPos.x, a.targetPos.x, progress);
      const desiredZ = THREE.MathUtils.lerp(a.startPos.z, a.targetPos.z, progress) + curveBend;

      _v1.set(desiredX, 0, desiredZ).sub(a.pos);
      const dist = _v1.length();
      if (dist > 0.05) {
        const moveSpeed = Math.min(7.4, dist * 4.5);
        a.vel.copy(_v1).normalize().multiplyScalar(moveSpeed);
        a.pos.addScaledVector(a.vel, dt);
        a.facing = Math.atan2(a.vel.x, a.vel.z);
      } else {
        a.vel.set(0, 0, 0);
        a.facing = Math.atan2(PITCH_HALF_X - a.pos.x, -a.pos.z);
      }
      a.gaitPhase += a.vel.length() * dt * 1.4;
      a.rig.root.position.copy(a.pos);
      a.rig.root.rotation.y = a.facing;
    }

    // Ball tracks to routine pass receiver cleanly so user can fire one-touch or volley!
    if (this.shotPhase === 'idle' && this.routinePassTarget) {
      this.ballPos.x += this.ballVel.x * dt;
      this.ballPos.z += this.ballVel.z * dt;
      this.ballVel.y -= 13.5 * dt;
      this.ballPos.y = Math.max(BALL_RADIUS, this.ballPos.y + this.ballVel.y * dt);

      const dTarget = Math.hypot(
        this.ballPos.x - this.routinePassTarget.pos.x,
        this.ballPos.z - this.routinePassTarget.pos.z
      );

      if (this.routineStep === 'pass_1' && (dTarget < 1.15 || this.routineTimer > 0.85)) {
        if (this.routineId === 'tabela_curva' || this.routineId === 'escanteio_curto') {
          // One-two relay pass onto runner1!
          const runner1 = this.drillActors.find((a) => a.role === 'runner1');
          if (runner1) {
            this.routinePassTarget.kickTimer = 0.4;
            this.routinePassTarget = runner1;
            this.routineStep = 'pass_2';
            const isCross = this.routineId === 'escanteio_curto';
            this.ballVel.set(
              (runner1.targetPos.x - this.ballPos.x) * (isCross ? 1.15 : 1.55),
              isCross ? 6.4 : 0.6,
              (runner1.targetPos.z - this.ballPos.z) * (isCross ? 1.15 : 1.55)
            );
            this.telemetry.activeRoutineStep = '2/2 · Passe açucarado — aperte CHUTAR [Espaço]!';
            audioSynth.playKick(0.55);
            this.emitTelemetry();
          }
        } else {
          this.routineStep = 'finish_ready';
          this.activeShooterOverride = this.routinePassTarget;
          this.ballVel.multiplyScalar(0.18);
          this.ballPos.set(
            this.routinePassTarget.pos.x + 0.55,
            BALL_RADIUS,
            this.routinePassTarget.pos.z
          );
          this.telemetry.activeRoutineStep = 'Bola dominada na área — aperte CHUTAR [Espaço]!';
          this.emitTelemetry();
        }
      } else if (this.routineStep === 'pass_2' && dTarget < 1.3) {
        this.routineStep = 'finish_ready';
        this.activeShooterOverride = this.routinePassTarget;
        this.ballVel.multiplyScalar(0.12);
        this.telemetry.activeRoutineStep = 'Janela de finalização — aperte CHUTAR [Espaço]!';
        this.emitTelemetry();
      }

      this.ballMesh.position.copy(this.ballPos);
      this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    }
  }

  private updateCamera(dt: number, elapsed: number) {
    if (this.cameraMode === 'orbit') {
      this.orbitControls.enabled = true;
      this.orbitControls.update();
      return;
    }

    this.orbitControls.enabled = false;
    const bx = this.ballPos.x;
    const bz = this.ballPos.z;

    if (this.cameraMode === 'taker') {
      const dx = PITCH_HALF_X - this.ballSpot.x;
      const dz = -this.ballSpot.z;
      const len = Math.max(1, Math.hypot(dx, dz));
      const ux = dx / len;
      const uz = dz / len;

      if (this.shotPhase === 'flight' || this.shotPhase === 'settled') {
        _camGoalPos.set(
          THREE.MathUtils.clamp(bx - ux * 8.5, -10, PITCH_HALF_X - 4),
          3.4,
          THREE.MathUtils.clamp(bz - uz * 8.5, -22, 22)
        );
        _camGoalLook.set(PITCH_HALF_X, 1.35, THREE.MathUtils.clamp(bz * 0.5, -5, 5));
      } else {
        const backDist = this.drillType === 'penalti' ? 6.2 : 7.6;
        _camGoalPos.set(this.ballSpot.x - ux * backDist, this.drillType === 'penalti' ? 2.25 : 2.9, this.ballSpot.z - uz * backDist);
        _camGoalLook.set(PITCH_HALF_X, 1.45, this.shotCfg.aimX * 1.8);
      }
    } else if (this.cameraMode === 'tv_box') {
      _camGoalPos.set(14, 15.5, 22);
      _camGoalLook.set(THREE.MathUtils.lerp(28, bx, 0.35), 1.0, THREE.MathUtils.lerp(0, bz, 0.35));
    } else {
      // gk_view (behind the net looking at shooter!)
      _camGoalPos.set(PITCH_HALF_X + 5.6, 2.35, 0);
      _camGoalLook.set(bx, 1.15, bz);
    }

    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camGoalPos.x, 5.5, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camGoalPos.y, 5.5, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camGoalPos.z, 5.5, dt);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, _camGoalLook.x, 7.0, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, _camGoalLook.y, 7.0, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, _camGoalLook.z, 7.0, dt);

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);

    // Keep unused elapsed reference clean
    void elapsed;
  }

  private tick(dtRaw: number, elapsed: number) {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw)) * (this.slowMo && this.shotPhase === 'flight' ? 0.35 : 1);

    // 1. Approach Run-Up before Shot Release
    if (this.shotPhase === 'approach') {
      this.kickerRunTimer -= dt;
      const shooter = this.activeShooterOverride;
      if (!shooter) {
        _v1.set(this.ballPos.x - 0.55, 0, this.ballPos.z).sub(this.kickerPos);
        const d = _v1.length();
        if (d > 0.1) {
          this.kickerPos.addScaledVector(_v1.normalize(), Math.min(d, 7.2 * dt));
          this.kickerGait += dt * 11;
          this.kickerRig.root.position.copy(this.kickerPos);
        }
      }
      if (this.kickerRunTimer <= 0) {
        if (this.activeShooterOverride) {
          this.activeShooterOverride.kickTimer = 0.42;
        }
        this.launchBallOnShot();
      }
    }

    // 2. Step Tactical Routine Choreography
    this.stepTacticalRoutine(dt);

    // 3. Step Ball & Collision Physics
    this.stepBallPhysics(dt);

    // 4. Settled Auto-Reset Countdown
    if (this.shotPhase === 'settled') {
      this.settleResetTimer -= dtRaw;
      if (this.settleResetTimer <= 0) {
        this.resetDrillPositions();
      }
    }

    // 5. Update Wall Jump & Wobble
    if (this.wallJumpActive) {
      this.wallJumpTimer -= dt;
      const jumpPeak = 0.72;
      for (const u of this.wallUnits) {
        if (this.wallJumpTimer <= 0) {
          const jt = Math.abs(this.wallJumpTimer);
          u.jumpOffset = jt < 0.55 ? Math.sin((jt / 0.55) * Math.PI) * jumpPeak : 0;
        }
        u.group.position.y = u.jumpOffset;
      }
      if (this.wallJumpTimer < -0.6) {
        this.wallJumpActive = false;
        for (const u of this.wallUnits) {
          u.jumpOffset = 0;
          u.group.position.y = 0;
        }
      }
    }
    for (const u of this.wallUnits) {
      if (u.wobble > 0) {
        u.wobble = Math.max(0, u.wobble - dt * 2.4);
        u.group.rotation.x = Math.sin(elapsed * 22) * u.wobble * 0.22;
      } else {
        u.group.rotation.x = 0;
      }
      if (u.rig) {
        animateArticulatedCharacter(u.rig, {
          dt,
          elapsed,
          speed: u.jumpOffset > 0.08 ? 2.5 : 0,
          gaitPhase: elapsed * 3,
          mode: 'idle',
        });
      }
    }

    // 6. Animate Kicker
    if (this.kickerKickTimer > 0) this.kickerKickTimer = Math.max(0, this.kickerKickTimer - dt);
    if (this.kickerCelebrateTimer > 0) this.kickerCelebrateTimer = Math.max(0, this.kickerCelebrateTimer - dt);

    const kickerMode =
      this.kickerCelebrateTimer > 0
        ? 'celebrate'
        : this.kickerKickTimer > 0
        ? 'kick'
        : this.shotPhase === 'approach'
        ? 'run'
        : 'idle';

    animateArticulatedCharacter(this.kickerRig, {
      dt,
      elapsed,
      speed: this.shotPhase === 'approach' ? 6.5 : 0,
      gaitPhase: this.kickerGait,
      mode: kickerMode,
      kickProgress: this.kickerKickTimer > 0 ? 1 - this.kickerKickTimer / 0.44 : 1,
      celebrationStyle: 'siuuu',
      preferredFoot: this.kickerPlayer.preferredFoot ?? 'Direito',
      shootingStyle: this.shotCfg.technique,
    });
    if (this.kickerRig.clothUniforms) {
      this.kickerRig.clothUniforms.uClothTime.value = elapsed;
      this.kickerRig.clothUniforms.uClothSpeed.value = this.shotPhase === 'approach' ? 0.95 : 0.14;
    }

    // 7. Animate Tactical Drill Actors
    for (const a of this.drillActors) {
      const sp = a.vel.length();
      animateArticulatedCharacter(a.rig, {
        dt,
        elapsed,
        speed: sp,
        gaitPhase: a.gaitPhase,
        mode: a.kickTimer > 0 ? 'kick' : sp > 0.35 ? 'run' : 'idle',
        kickProgress: a.kickTimer > 0 ? 1 - a.kickTimer / 0.42 : 1,
      });
      if (a.rig.clothUniforms) {
        a.rig.clothUniforms.uClothTime.value = elapsed;
        a.rig.clothUniforms.uClothSpeed.value = Math.min(1.1, sp / 7);
      }
    }

    // 8. Animate Customizable Goalkeeper (Dive & Lateral Shuffle)
    if (this.gkDiveTimer > 0) {
      this.gkDiveTimer = Math.max(0, this.gkDiveTimer - dt);
      const diveNorm = 1 - this.gkDiveTimer / this.gkDiveDuration;
      const diveArc = Math.sin(diveNorm * Math.PI);
      this.gkPos.z = THREE.MathUtils.damp(this.gkPos.z, this.gkDiveTargetZ, 8.5, dt);
      this.gkPos.y = Math.max(0, (this.gkDiveTargetY - 0.7) * diveArc);
      this.gkRig.root.position.copy(this.gkPos);

      animateArticulatedCharacter(this.gkRig, {
        dt,
        elapsed,
        speed: 4,
        gaitPhase: elapsed * 6,
        mode: 'dive',
        diveDir: this.gkDiveDir,
        diveProgress: diveArc,
      });
    } else {
      this.gkPos.y = THREE.MathUtils.damp(this.gkPos.y, 0, 8, dt);
      this.gkRig.root.position.copy(this.gkPos);
      this.gkRig.root.rotation.y = Math.atan2(this.ballPos.x - this.gkPos.x, this.ballPos.z - this.gkPos.z);
      animateArticulatedCharacter(this.gkRig, {
        dt,
        elapsed,
        speed: 0.4,
        gaitPhase: elapsed * 4,
        mode: 'idle',
      });
    }

    // 9. Net Ripple Animation
    if (this.netRipple > 0 && this.netBaseZ) {
      this.netRipple = Math.max(0, this.netRipple - dt * 1.15);
      const posAttr = this.netMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = this.netBaseZ[i * 3];
        const by = this.netBaseZ[i * 3 + 1];
        const bz = this.netBaseZ[i * 3 + 2];
        const wave = Math.sin(elapsed * 22 + bx * 1.4 + by * 1.8) * this.netRipple * 0.42;
        posAttr.setZ(i, bz + wave);
      }
      posAttr.needsUpdate = true;
    }

    // 10. Rain Streaks Update
    if (this.rainMesh && this.rainMesh.visible) {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const drop = this.rainDrops[i];
        drop.y -= drop.speed * dtRaw;
        drop.x -= 2.2 * dtRaw;
        if (drop.y < 0) {
          drop.y = 26;
          drop.x = (Math.random() - 0.5) * 90;
        }
        _dummy.position.set(drop.x, drop.y, drop.z);
        _dummy.rotation.set(0.06, 0, -0.09);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // 11. Subtle Aim Reticle pulse rotation
    if (this.aimReticle.visible) {
      this.aimReticle.rotation.x = elapsed * 1.8;
    }

    // 12. Smooth Camera Update
    this.updateCamera(dtRaw, elapsed);
  }

  private startLoop() {
    const loop = () => {
      if (this.disposed) return;
      const dt = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;
      this.tick(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(loop);
      } else {
        this.frameId = requestAnimationFrame(loop);
      }
    };
    this.frameId = requestAnimationFrame(loop);
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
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

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (ev: PointerEvent) => {
    this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
  };

  private handlePointerUp = (ev: PointerEvent) => {
    const moved = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    if (moved > 8 || this.shotPhase !== 'idle' || this.routineStep !== 'idle') return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Check Goal Face Aim click first
    const goalHits = this.raycaster.intersectObject(this.goalHitPlane, false);
    if (goalHits.length > 0 && this.onAimPicked) {
      const pt = goalHits[0].point;
      const aimX = THREE.MathUtils.clamp(pt.z / (GOAL_HALF_WIDTH - 0.18), -1, 1);
      const aimY = THREE.MathUtils.clamp((pt.y - 0.25) / (GOAL_HEIGHT - 0.3), 0, 1);
      this.onAimPicked({ aimX, aimY });
      return;
    }

    // Otherwise check Pitch click in Free Kick mode to move ball spot
    if (this.drillType === 'falta' && this.onSpotPicked) {
      const pitchHits = this.raycaster.intersectObject(this.pitchMesh, false);
      if (pitchHits.length > 0) {
        const pt = pitchHits[0].point;
        const clampedX = THREE.MathUtils.clamp(pt.x, 10, 32);
        const clampedZ = THREE.MathUtils.clamp(pt.z, -18, 18);
        this.onSpotPicked({ x: Number(clampedX.toFixed(1)), z: Number(clampedZ.toFixed(1)) });
      }
    }
  };

  public applyLighting(preset: LightingPreset) {
    this.lighting = preset;
    if (this.skyDomeMat) {
      this.skyDomeMat.map?.dispose();
      this.skyDomeMat.map = createSkyDomeTexture(preset);
      this.skyDomeMat.needsUpdate = true;
    }

    if (preset === 'night') {
      this.scene.background = new THREE.Color(0x040914);
      this.scene.fog = new THREE.FogExp2(0x040914, 0.0045);
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLight.intensity = 2.15;
      this.keyLight.position.set(28, 48, 26);
      this.fillLight.color.setHex(0x60a5fa);
      this.fillLight.groundColor.setHex(0x0d2818);
      this.fillLight.intensity = 0.72;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.95;
    } else if (preset === 'sunset') {
      this.scene.background = new THREE.Color(0x2a1426);
      this.scene.fog = new THREE.FogExp2(0x2a1426, 0.0042);
      this.keyLight.color.setHex(0xffb074);
      this.keyLight.intensity = 2.35;
      this.keyLight.position.set(-46, 24, 28);
      this.fillLight.color.setHex(0xfb923c);
      this.fillLight.groundColor.setHex(0x1f2618);
      this.fillLight.intensity = 0.85;
      this.rimLight.color.setHex(0xfdba74);
      this.rimLight.intensity = 1.05;
    } else if (preset === 'orange_dusk') {
      this.scene.background = new THREE.Color(0x3a180d);
      this.scene.fog = new THREE.FogExp2(0x4a2010, 0.0048);
      this.keyLight.color.setHex(0xff8c3a);
      this.keyLight.intensity = 2.55;
      this.keyLight.position.set(-54, 18, 24);
      this.fillLight.color.setHex(0xfb923c);
      this.fillLight.groundColor.setHex(0x241f14);
      this.fillLight.intensity = 0.88;
      this.rimLight.color.setHex(0xfed7aa);
      this.rimLight.intensity = 1.1;
    } else if (preset === 'dawn_mist') {
      this.scene.background = new THREE.Color(0x647d94);
      this.scene.fog = new THREE.FogExp2(0x9fb4c7, 0.009);
      this.keyLight.color.setHex(0xffe8bd);
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(52, 18, -22);
      this.fillLight.color.setHex(0xcbd5e1);
      this.fillLight.groundColor.setHex(0x1f3d2b);
      this.fillLight.intensity = 0.92;
      this.rimLight.color.setHex(0xe2e8f0);
      this.rimLight.intensity = 0.86;
    } else if (preset === 'heavy_rain') {
      this.scene.background = new THREE.Color(0x182232);
      this.scene.fog = new THREE.FogExp2(0x1c2838, 0.0085);
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.88;
      this.keyLight.position.set(22, 46, 20);
      this.fillLight.color.setHex(0x64748b);
      this.fillLight.groundColor.setHex(0x112b1b);
      this.fillLight.intensity = 0.78;
      this.rimLight.color.setHex(0x94a3b8);
      this.rimLight.intensity = 1.12;
      this.setWeather('rain');
    } else {
      this.scene.background = new THREE.Color(0x8ecae6);
      this.scene.fog = new THREE.FogExp2(0x8ecae6, 0.003);
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.45;
      this.keyLight.position.set(32, 56, 22);
      this.fillLight.color.setHex(0xbae6fd);
      this.fillLight.groundColor.setHex(0x1c4527);
      this.fillLight.intensity = 0.95;
      this.rimLight.color.setHex(0xe0f2fe);
      this.rimLight.intensity = 0.65;
    }
  }

  public setWeather(weather: 'clear' | 'rain') {
    this.weather = weather;
    if (this.rainMesh) this.rainMesh.visible = weather === 'rain';
    this.pitchMat.roughness = this.lighting === 'heavy_rain' ? 0.30 : weather === 'rain' ? 0.44 : 0.88;
    this.pitchMat.envMapIntensity = this.lighting === 'heavy_rain' ? 1.5 : weather === 'rain' ? 1.3 : 0.65;
  }

  public setCameraMode(mode: TrainingCameraMode) {
    this.cameraMode = mode;
    if (mode === 'orbit') {
      this.orbitControls.target.set(PITCH_HALF_X - 4, 1.2, 0);
    }
  }

  public setSlowMo(enabled: boolean) {
    this.slowMo = enabled;
  }

  public updateShotSettings(shot: TrainingShotSettings) {
    this.shotCfg = { ...shot };
    this.updateAimAndTrajectory();
  }

  public updateBallSpot(spot: { x: number; z: number }) {
    this.ballSpot = { ...spot };
    if (this.shotPhase === 'idle' && this.routineStep === 'idle') {
      this.resetDrillPositions();
    }
  }

  public updateDrillAndRoutine(drillType: TrainingDrillType, routineId: TacticalPlayRoutineId) {
    const drillChanged = this.drillType !== drillType;
    this.drillType = drillType;
    this.routineId = routineId;
    if (drillChanged) {
      this.rebuildWall();
      this.rebuildDrillActors();
    }
    this.resetDrillPositions();
  }

  public updateWallConfig(wall: TrainingWallConfig) {
    const needsRebuild =
      this.wallCfg.count !== wall.count || this.wallCfg.style !== wall.style;
    this.wallCfg = { ...wall };
    if (needsRebuild) {
      this.rebuildWall();
    }
    if (this.shotPhase === 'idle') {
      this.positionWallUnits();
    }
  }

  public updateGoalkeeperConfig(gk: TrainingGoalkeeperConfig) {
    const needsRebuild =
      this.gkCfg.player.name !== gk.player.name ||
      Math.abs(this.gkCfg.heightCm - gk.heightCm) >= 1;
    this.gkCfg = { ...gk };
    if (needsRebuild) {
      this.rebuildGoalkeeper();
    }
    if (this.shotPhase === 'idle') {
      this.resetDrillPositions();
    }
  }

  public updateKickerAndClubs(params: {
    homeClub: Club;
    awayClub: Club;
    kicker: SquadPlayer;
    homeKit: KitChoice;
    awayKit: KitChoice;
  }) {
    const homeChanged =
      this.homeClub.id !== params.homeClub.id ||
      this.homeKit !== params.homeKit ||
      this.kickerPlayer.name !== params.kicker.name;
    const awayChanged =
      this.awayClub.id !== params.awayClub.id || this.awayKit !== params.awayKit;

    this.homeClub = params.homeClub;
    this.awayClub = params.awayClub;
    this.kickerPlayer = params.kicker;
    this.homeKit = params.homeKit;
    this.awayKit = params.awayKit;

    if (homeChanged) {
      this.rebuildKicker();
      if (this.drillType === 'jogada_tatica') this.rebuildDrillActors();
    }
    if (awayChanged) {
      this.rebuildGoalkeeper();
      this.rebuildWall();
      if (this.drillType === 'jogada_tatica') this.rebuildDrillActors();
    }
    this.resetDrillPositions();
  }

  public resetSessionStats() {
    this.telemetry = {
      ...this.telemetry,
      attempts: 0,
      goals: 0,
      saves: 0,
      posts: 0,
      misses: 0,
      lastSpeedKmh: 0,
      lastSpinRpm: 0,
      lastOutcome: 'ready',
      lastOutcomeLabel: 'Estatísticas zeradas · Pronto para bater',
    };
    this.emitTelemetry();
  }

  private emitTelemetry() {
    if (!this.disposed) {
      this.onTelemetry({ ...this.telemetry });
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.orbitControls.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.map && !std.map.userData?.sharedCached) std.map.dispose();
          if (std.normalMap && !std.normalMap.userData?.sharedCached) std.normalMap.dispose();
          if (std.roughnessMap && !std.roughnessMap.userData?.sharedCached) std.roughnessMap.dispose();
          if (std.bumpMap && !std.bumpMap.userData?.sharedCached) std.bumpMap.dispose();
          mat.dispose();
        });
      }
    });

    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BrazilStateWorldInfo } from '../data/brazilStatesWorld';
import { getClubKitColors } from '../data/clubCulture';
import { audioSynth } from './audioSynth';
import {
  animateArticulatedCharacter,
  buildCoachRig,
  buildPlayerRig,
  PlayerRig,
} from './playerMeshBuilder';
import { createContactShadowTexture } from './proceduralTextures';
import { Club, CustomCoachProfile, CustomPlayerProfile, LightingPreset } from '../types/football';

export type OpenWorldZoneId =
  | 'stadium'
  | 'training'
  | 'plaza'
  | 'press'
  | 'coach'
  | 'travel'
  | 'club_totem';

export interface OpenWorldNearbyTarget {
  id: string;
  zone: OpenWorldZoneId;
  title: string;
  actionLabel: string;
  clubId?: string;
  npcName?: string;
  npcRole?: string;
}

export interface OpenWorldSnapshot {
  playerX: number;
  playerZ: number;
  trainingGoals: number;
  shotsTaken: number;
  nearbyTarget: OpenWorldNearbyTarget | null;
  currentZoneLabel: string;
}

interface WorldInteractable {
  id: string;
  zone: OpenWorldZoneId;
  title: string;
  actionLabel: string;
  x: number;
  z: number;
  radius: number;
  clubId?: string;
  npcName?: string;
  npcRole?: string;
  markerMesh?: THREE.Object3D;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createBrazilianCalcadaTexture(maxAniso: number, baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Portuguese pavement wave pattern (Copacabana / Brazilian promenade style)
  ctx.strokeStyle = 'rgba(25, 32, 38, 0.35)';
  ctx.lineWidth = 14;
  for (let y = -32; y <= 544; y += 64) {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4) * 18;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 1600; i++) {
    const shade = 30 + (i % 24);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
    ctx.fillRect((i * 73) % 256, (i * 137) % 256, 2, 2);
  }

  // Yellow dashed centerline
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(124, 16, 8, 88);
  ctx.fillRect(124, 148, 8, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createTrainingPitchTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  const stripes = 10;
  const sw = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7a38' : '#24893f';
    ctx.fillRect(i * sw, 0, sw + 1, 640);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, 968, 584);
  ctx.beginPath();
  ctx.moveTo(512, 28);
  ctx.lineTo(512, 612);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 320, 74, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty boxes
  ctx.strokeRect(28, 150, 128, 340);
  ctx.strokeRect(868, 150, 128, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 146, 512, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase().slice(0, 24), 256, 78);

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px sans-serif';
  ctx.fillText(subtitle.toUpperCase().slice(0, 34), 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildHumanoidCharacter(params: {
  jerseyColor: string;
  shortsColor: string;
  skinTone: string;
  hairColor: string;
}): {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
} {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: params.skinTone,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
  });
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    color: params.jerseyColor,
    roughness: 0.72,
    metalness: 0.03,
    sheen: 0.35,
    sheenRoughness: 0.7,
  });
  const shortsMat = new THREE.MeshPhysicalMaterial({
    color: params.shortsColor,
    roughness: 0.74,
    metalness: 0.03,
  });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: 0x111418,
    roughness: 0.24,
    metalness: 0.3,
    clearcoat: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: params.hairColor, roughness: 0.86 });

  // Ground shadow disc
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.85, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.24, 6, 12), shortsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    knee.position.y = -0.39;
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.26, 6, 12), sockMat);
    calf.position.y = -0.58;
    calf.castShadow = true;
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 12), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1.05, 1.0, 0.78);
    boot.position.set(0, -0.79, 0.065);
    boot.castShadow = true;
    pivot.add(thigh, knee, calf, boot);
    return pivot;
  };

  const leftLeg = makeLeg(-0.125);
  const rightLeg = makeLeg(0.125);
  group.add(leftLeg, rightLeg);

  // Sculpted pelvis
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), shortsMat);
  pelvis.scale.set(1.08, 0.65, 0.78);
  pelvis.position.y = 0.86;
  pelvis.castShadow = true;
  group.add(pelvis);

  // Sculpted V-taper Athletic Torso
  const torsoPts = [
    new THREE.Vector2(0.165, -0.28),
    new THREE.Vector2(0.182, -0.14),
    new THREE.Vector2(0.228, 0.14),
    new THREE.Vector2(0.248, 0.26),
    new THREE.Vector2(0.115, 0.34),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  torsoGeo.scale(1.06, 1.0, 0.74);
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.y = 1.2;
  torso.castShadow = true;
  group.add(torso);

  // Sculpted Arms (Deltoid -> Sleeve -> Forearm -> Hand)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.275, 1.44, 0);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), jerseyMat);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 6, 12), jerseyMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    elbow.position.y = -0.25;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 6, 10), skinMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
    hand.scale.set(0.78, 1.15, 0.92);
    hand.position.y = -0.54;
    pivot.add(deltoid, sleeve, elbow, forearm, hand);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  group.add(leftArm, rightArm);

  // Neck + Sculpted Head + Ears + Eyes + Brows + Nose + Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 0.14, 14), skinMat);
  neck.position.y = 1.56;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), skinMat);
  head.scale.set(0.88, 1.08, 0.98);
  head.position.y = 1.74;
  head.castShadow = true;
  group.add(head);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), skinMat);
    ear.scale.set(0.45, 1.05, 0.72);
    ear.position.set(side * 0.144, 1.735, -0.01);
    const eyeWhite = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    eyeWhite.position.set(side * 0.052, 1.76, 0.142);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.008, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    pupil.position.set(side * 0.052, 1.76, 0.155);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.1;
    brow.position.set(side * 0.052, 1.792, 0.144);
    group.add(ear, eyeWhite, pupil, brow);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), skinMat);
  nose.scale.set(0.85, 1.1, 1.25);
  nose.position.set(0, 1.725, 0.158);
  group.add(nose);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hair.scale.set(0.89, 1.08, 1.0);
  hair.position.y = 1.765;
  hair.rotation.x = -0.22;
  group.add(hair);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export class OpenWorldEngine3D {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private worldGroup = new THREE.Group();

  private stateInfo: BrazilStateWorldInfo;
  private activeClub: Club;
  private customPlayer: CustomPlayerProfile | null;
  private lighting: LightingPreset = 'day';
  private onSnapshot: (snap: OpenWorldSnapshot) => void;
  private onInteractRequest: (target: OpenWorldNearbyTarget) => void;

  private playerRig!: PlayerRig;
  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerVel = new THREE.Vector3();
  private playerFacing = Math.PI; // facing -Z (towards Stadium)
  private walkPhase = 0;
  private kickAnimTimer = 0;

  // Interactive Open World Football (Training Pitch & Streets)
  private ballMesh!: THREE.Mesh;
  private ballPos = new THREE.Vector3(24, 0.24, 4);
  private ballVel = new THREE.Vector3();
  private trainingGoals = 0;
  private shotsTaken = 0;
  private goalResetTimer = 0;

  // Orbiting Camera State
  private camYaw = 0; // behind player looking -Z
  private camPitch = 0.34;
  private camDistance = 9.5;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input
  private heldKeys = new Set<string>();
  private virtualInput = { x: 0, z: 0, sprint: false };
  private inputSuspended = false;

  // World Landmarks & NPCs
  private interactables: WorldInteractable[] = [];
  private animatedNpcList: { group: THREE.Group; rig?: PlayerRig; isCoach?: boolean; basePos: THREE.Vector3; phase: number }[] = [];
  private beaconRings: THREE.Mesh[] = [];
  private lastSnapEmit = 0;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();

  constructor(
    container: HTMLElement,
    params: {
      stateInfo: BrazilStateWorldInfo;
      club: Club;
      customPlayer: CustomPlayerProfile | null;
      lighting: LightingPreset;
      onSnapshot: (snap: OpenWorldSnapshot) => void;
      onInteractRequest: (target: OpenWorldNearbyTarget) => void;
    }
  ) {
    this.container = container;
    this.stateInfo = params.stateInfo;
    this.activeClub = params.club;
    this.customPlayer = params.customPlayer;
    this.lighting = params.lighting;
    this.onSnapshot = params.onSnapshot;
    this.onInteractRequest = params.onInteractRequest;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.1, 320);

    this.setupLighting();
    this.scene.add(this.worldGroup);
    this.buildPlayer();
    this.buildBall();
    this.rebuildStateWorld(this.stateInfo, this.activeClub);
    this.applyLighting(this.lighting);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot(true);
    this.startLoop();
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0x9bd6ff, 0x305832, 0.72);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4dd, 1.55);
    this.keyLight.position.set(48, 72, 36);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 75;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 180;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
  }

  public applyLighting(preset: LightingPreset) {
    this.lighting = preset;
    const biome = this.stateInfo.biome;
    if (preset === 'day') {
      this.scene.background = new THREE.Color(biome.skyDay);
      this.scene.fog = new THREE.FogExp2(biome.skyDay, 0.0068);
      this.keyLight.color.setHex(0xfff6e3);
      this.keyLight.intensity = 1.6;
      this.keyLight.position.set(48, 75, 36);
      this.hemiLight.intensity = 0.78;
    } else if (preset === 'sunset') {
      this.scene.background = new THREE.Color(biome.skySunset);
      this.scene.fog = new THREE.FogExp2(biome.skySunset, 0.008);
      this.keyLight.color.setHex(0xff9d5c);
      this.keyLight.intensity = 1.35;
      this.keyLight.position.set(-60, 26, 40);
      this.hemiLight.intensity = 0.56;
    } else if (preset === 'orange_dusk') {
      this.scene.background = new THREE.Color(0x43180c);
      this.scene.fog = new THREE.FogExp2(0x43180c, 0.0085);
      this.keyLight.color.setHex(0xff8c3a);
      this.keyLight.intensity = 1.48;
      this.keyLight.position.set(-64, 20, 32);
      this.hemiLight.intensity = 0.58;
    } else if (preset === 'dawn_mist') {
      this.scene.background = new THREE.Color(0x6d8499);
      this.scene.fog = new THREE.FogExp2(0xa5b9cb, 0.012);
      this.keyLight.color.setHex(0xffe9c2);
      this.keyLight.intensity = 1.25;
      this.keyLight.position.set(58, 22, -28);
      this.hemiLight.intensity = 0.72;
    } else if (preset === 'heavy_rain') {
      this.scene.background = new THREE.Color(0x1a2433);
      this.scene.fog = new THREE.FogExp2(0x1e293b, 0.011);
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.1;
      this.keyLight.position.set(24, 52, 20);
      this.hemiLight.intensity = 0.52;
    } else {
      this.scene.background = new THREE.Color(biome.skyNight);
      this.scene.fog = new THREE.FogExp2(biome.skyNight, 0.0095);
      this.keyLight.color.setHex(0xa8c6ff);
      this.keyLight.intensity = 0.85;
      this.keyLight.position.set(30, 62, -25);
      this.hemiLight.intensity = 0.42;
    }
  }

  private buildPlayer() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const kitColors = getClubKitColors(this.activeClub, 'home');
    const cp = this.customPlayer;
    const hScale = cp ? THREE.MathUtils.clamp(cp.heightCm / 178, 0.9, 1.15) : 1.0;
    const bScale =
      cp?.buildType === 'robusto'
        ? 1.18
        : cp?.buildType === 'forte'
        ? 1.13
        : cp?.buildType === 'musculoso'
        ? 1.1
        : cp?.buildType === 'esguio'
        ? 0.9
        : 1.0;
    this.playerRig = buildPlayerRig(
      {
        number: cp?.number ?? 10,
        name: cp?.name ?? 'Atleta',
        position: cp?.position ?? 'ATA',
        rating: 84,
        pace: cp?.attributes.pace ?? 82,
        shooting: cp?.attributes.shooting ?? 82,
        passing: cp?.attributes.passing ?? 80,
        dribbling: cp?.attributes.dribbling ?? 84,
        defending: cp?.attributes.defending ?? 55,
        physical: cp?.attributes.physical ?? 76,
        skinTone: cp?.skinTone ?? '#d9a47e',
        hairColor: cp?.hairColor ?? '#181512',
        hairStyle: cp?.hairStyle ?? 'fade',
        beardStyle: cp?.beardStyle ?? 'none',
        bootColor: cp?.bootColor ?? '#10b981',
        heightCm: cp?.heightCm ?? 179,
        weightKg: cp?.weightKg ?? 75,
        muscleTone: cp?.muscleTone ?? 70,
        heightScale: hScale,
        buildScale: bScale,
        bodyType: cp?.buildType ?? 'atletico',
        preferredFoot: cp?.preferredFoot ?? 'Direito',
        runningStyle: cp?.runningStyle ?? 'explosivo',
        shootingStyle: cp?.shootingStyle ?? 'colocado',
      },
      kitColors,
      shadowTex,
      maxAniso,
      !this.isSoftwareGl,
      { club: this.activeClub, kitChoice: 'home' }
    );
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);
  }

  private buildBall() {
    const ballCanvas = document.createElement('canvas');
    ballCanvas.width = 128;
    ballCanvas.height = 128;
    const ctx = ballCanvas.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#0f172a';
    for (let y = 12; y < 128; y += 36) {
      for (let x = 12; x < 128; x += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const ballTex = new THREE.CanvasTexture(ballCanvas);
    ballTex.colorSpace = THREE.SRGBColorSpace;
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 16),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.35, metalness: 0.05 })
    );
    this.ballMesh.castShadow = true;
    this.ballMesh.position.copy(this.ballPos);
    this.scene.add(this.ballMesh);
  }

  public setStateAndClub(nextState: BrazilStateWorldInfo, nextClub: Club) {
    this.stateInfo = nextState;
    this.activeClub = nextClub;

    // Refresh player jersey colors
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.disposeObject(this.playerRig.root);
    }
    this.buildPlayer();
    this.playerPos.set(0, 0, 12);
    this.playerVel.set(0, 0, 0);
    this.ballPos.set(24, 0.24, 4);
    this.ballVel.set(0, 0, 0);

    this.rebuildStateWorld(nextState, nextClub);
    this.applyLighting(this.lighting);
    this.emitSnapshot(true);
  }

  public teleportToZone(zone: OpenWorldZoneId) {
    const target = this.interactables.find((i) => i.zone === zone);
    if (!target) return;
    if (zone === 'training') {
      this.playerPos.set(22, 0, 4);
      this.ballPos.set(25, 0.24, 4);
      this.ballVel.set(0, 0, 0);
    } else {
      this.playerPos.set(target.x, 0, target.z + (target.z < 0 ? 5.5 : -5.5));
    }
    this.playerVel.set(0, 0, 0);
    this.emitSnapshot(true);
  }

  public triggerNearbyInteract() {
    const target = this.findNearbyInteractable();
    if (target) {
      this.onInteractRequest(target);
    }
  }

  public kickBall() {
    this.kickAnimTimer = 0.4;
    const dist = Math.hypot(this.ballPos.x - this.playerPos.x, this.ballPos.z - this.playerPos.z);
    if (dist < 2.6) {
      const fx = Math.sin(this.playerFacing);
      const fz = Math.cos(this.playerFacing);
      this.ballVel.set(fx * 20, 4.4, fz * 20);
      this.shotsTaken++;
      audioSynth.playKick();
      this.emitSnapshot(true);
    }
  }

  public setVirtualInput(x: number, z: number, sprint: boolean) {
    this.virtualInput.x = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualInput.z = THREE.MathUtils.clamp(z, -1, 1);
    this.virtualInput.sprint = sprint;
  }

  public rotateCamera(deltaYaw: number, deltaPitch = 0) {
    this.camYaw += deltaYaw;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + deltaPitch, 0.14, 0.92);
  }

  public setInputSuspended(suspended: boolean) {
    this.inputSuspended = suspended;
    if (suspended) this.heldKeys.clear();
  }

  private disposeObject(root: THREE.Object3D) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      }
    });
  }

  private rebuildStateWorld(state: BrazilStateWorldInfo, club: Club) {
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      this.disposeObject(child);
    }
    this.interactables = [];
    this.animatedNpcList = [];
    this.beaconRings = [];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const biome = state.biome;
    const primaryHex = club.colors.primary || biome.accentHex;
    const secondaryHex = club.colors.secondary || '#ffffff';

    // 1. Extended Natural Terrain (280x280m, no boxed indoor walls)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.MeshStandardMaterial({ color: biome.groundTint, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Horizon undulating hills around perimeter (beyond playable 75m radius)
    const hillMat = new THREE.MeshStandardMaterial({ color: biome.groundTint, roughness: 0.95 });
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 108 + (i % 3) * 14;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 4) * 6, 14 + (i % 3) * 6, 12), hillMat);
      hill.position.set(Math.cos(angle) * dist, 5, Math.sin(angle) * dist);
      this.worldGroup.add(hill);
    }

    // 2. Central Brazilian Calcadao Promenade & Crossroads (offset Y=0.025 to prevent Z-fighting)
    const plazaTex = createBrazilianCalcadaTexture(maxAniso, `#${biome.plazaTint.toString(16).padStart(6, '0')}`);
    const centralPlaza = new THREE.Mesh(
      new THREE.CircleGeometry(18, 40),
      new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.85 })
    );
    centralPlaza.rotation.x = -Math.PI / 2;
    centralPlaza.position.y = 0.025;
    centralPlaza.receiveShadow = true;
    this.worldGroup.add(centralPlaza);

    const roadTex = createRoadTexture(maxAniso);
    const nsRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 96),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82 })
    );
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.y = 0.02;
    nsRoad.receiveShadow = true;
    this.worldGroup.add(nsRoad);

    const ewRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 9),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82 })
    );
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.position.set(0, 0.022, 4);
    ewRoad.receiveShadow = true;
    this.worldGroup.add(ewRoad);

    // 3. Central Monument: Marco Zero do Futebol Estadual (multi-part composite)
    const monument = new THREE.Group();
    const plinth1 = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.6, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    );
    plinth1.position.y = 0.225;
    const plinth2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.9, 1.4, 16),
      new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.45, metalness: 0.2 })
    );
    plinth2.position.y = 1.15;
    const goldenBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.9 })
    );
    goldenBall.position.y = 2.55;
    goldenBall.castShadow = true;
    monument.add(plinth1, plinth2, goldenBall);
    monument.position.set(0, 0, 0);
    this.worldGroup.add(monument);

    // 4. Estádio Monumental do Estado (North: z = -44) — 8-part Composite Landmark
    const stadium = new THREE.Group();
    const stadBase = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 30, 5.5, 32),
      new THREE.MeshStandardMaterial({ color: 0x2a343d, roughness: 0.75 })
    );
    stadBase.position.y = 2.75;
    stadBase.castShadow = true;
    stadBase.receiveShadow = true;
    const stadUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(31, 28, 5, 32),
      new THREE.MeshStandardMaterial({ color: secondaryHex, roughness: 0.65 })
    );
    stadUpper.position.y = 7.8;
    const stadRibbon = new THREE.Mesh(
      new THREE.CylinderGeometry(31.2, 31.2, 1.1, 32),
      new THREE.MeshStandardMaterial({
        color: primaryHex,
        emissive: primaryHex,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      })
    );
    stadRibbon.position.y = 7.4;
    const stadRoof = new THREE.Mesh(
      new THREE.TorusGeometry(26, 4.2, 12, 36),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.35 })
    );
    stadRoof.rotation.x = Math.PI / 2;
    stadRoof.position.y = 10.6;

    // Stadium Entry Portal Canopy (z = +29 relative to stadium center)
    const gateFrame = new THREE.Mesh(
      new THREE.BoxGeometry(11, 5.2, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.5, metalness: 0.4 })
    );
    gateFrame.position.set(0, 2.6, 28.5);
    const gateBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 2.8),
      new THREE.MeshStandardMaterial({
        map: createBannerTexture(club.stadium, `${club.name} · ${state.code}`, primaryHex, '#fbbf24', maxAniso),
        roughness: 0.4,
      })
    );
    gateBanner.position.set(0, 5.6, 30.15);

    // 4 Stadium Floodlight Towers
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5d6, emissiveIntensity: 1.5 });
    [
      [-22, -16],
      [22, -16],
      [-22, 16],
      [22, 16],
    ].forEach(([tx, tz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 19, 8), towerMat);
      pole.position.set(tx, 9.5, tz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 1.2), lampMat);
      head.position.set(tx, 19.2, tz);
      stadium.add(pole, head);
    });

    stadium.add(stadBase, stadUpper, stadRibbon, stadRoof, gateFrame, gateBanner);
    stadium.position.set(0, 0, -46);
    this.worldGroup.add(stadium);

    this.addInteractable({
      id: 'zone-stadium',
      zone: 'stadium',
      title: club.stadium,
      actionLabel: `Entrar no ${club.stadium} para Jogar`,
      x: 0,
      z: -14.5,
      radius: 4.5,
      clubId: club.id,
    });

    // 5. Campo de Treino Estadual (East: x = 35, z = 4) — Real Goal Scoring Pitch!
    const pitchGroup = new THREE.Group();
    const pitchTex = createTrainingPitchTexture(maxAniso);
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 21),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.88 })
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.y = 0.03;
    pitchMesh.receiveShadow = true;
    pitchGroup.add(pitchMesh);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.6 });
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      wireframe: true,
    });
    const buildGoal = (gx: number, sign: number) => {
      const g = new THREE.Group();
      const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 10), postMat);
      leftPost.position.set(0, 1.25, -3.2);
      const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 10), postMat);
      rightPost.position.set(0, 1.25, 3.2);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.56, 10), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(0, 2.5, 0);
      const net = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.45, 6.3), netMat);
      net.position.set(sign * 0.9, 1.22, 0);
      g.add(leftPost, rightPost, bar, net);
      g.position.set(gx, 0, 0);
      return g;
    };
    pitchGroup.add(buildGoal(-16.1, -1), buildGoal(16.1, 1));

    // Training cones
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    for (let i = 0; i < 6; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 10), coneMat);
      cone.position.set(-8 + i * 3.2, 0.225, i % 2 === 0 ? -4 : 4);
      cone.castShadow = true;
      pitchGroup.add(cone);
    }

    pitchGroup.position.set(35, 0, 4);
    this.worldGroup.add(pitchGroup);

    this.addInteractable({
      id: 'zone-training',
      zone: 'training',
      title: `CT Estadual ${state.code}`,
      actionLabel: 'Chute a Gol com Espaço · Resetar Bola',
      x: 20,
      z: 4,
      radius: 3.5,
    });

    // 6. Praça dos Clubes do Estado (West: x = -33, z = 4) — State Club Totems
    const clubPlaza = new THREE.Group();
    const clubPlazaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 36),
      new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.84 })
    );
    clubPlazaFloor.rotation.x = -Math.PI / 2;
    clubPlazaFloor.position.y = 0.03;
    clubPlazaFloor.receiveShadow = true;
    clubPlaza.add(clubPlazaFloor);
    clubPlaza.position.set(-33, 0, 4);
    this.worldGroup.add(clubPlaza);

    const displayClubs = state.clubs.slice(0, 6);
    displayClubs.forEach((sc, idx) => {
      const ang = (idx / Math.max(1, displayClubs.length)) * Math.PI * 1.4 - Math.PI * 0.7;
      const tx = -33 + Math.cos(ang) * 9.5;
      const tz = 4 + Math.sin(ang) * 9.5;

      const totem = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.15, 0.6, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      );
      base.position.y = 0.3;
      const column = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 2.2, 0.55),
        new THREE.MeshStandardMaterial({ color: sc.colors.primary, roughness: 0.45 })
      );
      column.position.y = 1.7;
      column.castShadow = true;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.9, 0.2),
        new THREE.MeshStandardMaterial({
          map: createBannerTexture(sc.shortName, `OVR ${sc.rating.ovr} · ${sc.city}`, sc.colors.primary, '#fde047', maxAniso),
          roughness: 0.4,
        })
      );
      board.position.y = 3.25;
      totem.add(base, column, board);
      totem.position.set(tx, 0, tz);
      totem.lookAt(-33, 0, 4);
      this.worldGroup.add(totem);

      this.addInteractable({
        id: `totem-${sc.id}`,
        zone: 'club_totem',
        title: sc.name,
        actionLabel: `Representar ${sc.shortName} ou Jogar Clássico`,
        x: tx,
        z: tz,
        radius: 2.8,
        clubId: sc.id,
      });
    });

    // 7. Estúdio de Imprensa & Zona Mista (NW: x = -23, z = -19) + Repórter IA NPC
    const pressGroup = new THREE.Group();
    const boothBody = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 3.4, 5),
      new THREE.MeshStandardMaterial({ color: 0x142129, roughness: 0.5 })
    );
    boothBody.position.y = 1.7;
    boothBody.castShadow = true;
    const boothGlass = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 1.6, 0.2),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: this.isSoftwareGl ? 0.35 : 0.7,
        transmission: this.isSoftwareGl ? 0 : 0.65,
      })
    );
    boothGlass.position.set(0, 1.9, 2.55);
    const boothSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.1, 0.3),
      new THREE.MeshStandardMaterial({
        map: createBannerTexture('IMPRENSA & TV', `COBERTURA ${state.name}`, '#0f172a', '#38bdf8', maxAniso),
      })
    );
    boothSign.position.set(0, 4.0, 2.3);
    pressGroup.add(boothBody, boothGlass, boothSign);
    pressGroup.position.set(-23, 0, -19);
    this.worldGroup.add(pressGroup);

    const reporterRig = buildHumanoidCharacter({
      jerseyColor: '#0284c7',
      shortsColor: '#0f172a',
      skinTone: '#d9a47e',
      hairColor: '#2c221b',
    });
    reporterRig.group.position.set(-23, 0, -14.5);
    this.worldGroup.add(reporterRig.group);
    this.animatedNpcList.push({
      group: reporterRig.group,
      basePos: new THREE.Vector3(-23, 0, -14.5),
      phase: 0.5,
    });

    this.addInteractable({
      id: 'zone-press',
      zone: 'press',
      title: `Repórter Esportivo (${state.code})`,
      actionLabel: 'Entrevista ao Vivo com IA & Notícias',
      x: -23,
      z: -14.5,
      radius: 3.4,
      npcName: 'Mariana Costa',
      npcRole: `Repórter de campo da ${state.federation}`,
    });

    // 8. Central do Técnico / Academia (NE: x = 23, z = -19) + Técnico IA NPC
    const coachGroup = new THREE.Group();
    const ctPavilion = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 3.4, 5),
      new THREE.MeshStandardMaterial({ color: 0x18251e, roughness: 0.55 })
    );
    ctPavilion.position.y = 1.7;
    ctPavilion.castShadow = true;
    const ctSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.1, 0.3),
      new THREE.MeshStandardMaterial({
        map: createBannerTexture('CENTRAL TÉCNICA', `${state.federation} · CARREIRA`, '#064e3b', '#10b981', maxAniso),
      })
    );
    ctSign.position.set(0, 4.0, 2.3);
    coachGroup.add(ctPavilion, ctSign);
    coachGroup.position.set(23, 0, -19);
    this.worldGroup.add(coachGroup);

    const defaultCoach: CustomCoachProfile = {
      name: 'Professor Renato',
      nationalityState: state.code,
      outfit: 'agasalho_clube',
      suitColor: '#0f172a',
      accentColor: '#10b981',
      skinTone: '#b57b52',
      hairStyle: 'short',
      hairColor: '#3f3b37',
      beardStyle: 'stubble',
      glasses: false,
      cap: false,
      heightCm: 179,
      buildType: 'atletico',
      sidelineStyle: 'motivador',
      preferredFormation: '4-3-3',
    };
    const coachRig = buildCoachRig(
      defaultCoach,
      club.colors,
      createContactShadowTexture(),
      !this.isSoftwareGl
    );
    coachRig.root.position.set(23, 0, -14.5);
    this.worldGroup.add(coachRig.root);
    this.animatedNpcList.push({
      group: coachRig.root,
      rig: coachRig,
      isCoach: true,
      basePos: new THREE.Vector3(23, 0, -14.5),
      phase: 2.1,
    });

    this.addInteractable({
      id: 'zone-coach',
      zone: 'coach',
      title: `Treinador Chefe (${club.shortName})`,
      actionLabel: 'Falar com Técnico IA & Carreira',
      x: 23,
      z: -14.5,
      radius: 3.4,
      npcName: 'Professor Renato',
      npcRole: `Técnico experiente do futebol de ${state.name}`,
    });

    // 9. Terminal Brasil 27 Estados (South: x = 0, z = 44) — Interstate Portal!
    const travelGroup = new THREE.Group();
    const leftPillar = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 6.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4, metalness: 0.3 })
    );
    leftPillar.position.set(-5.2, 3.1, 0);
    const rightPillar = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 6.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4, metalness: 0.3 })
    );
    rightPillar.position.set(5.2, 3.1, 0);
    const archTop = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, 2.0, 2.0),
      new THREE.MeshStandardMaterial({
        map: createBannerTexture('PORTAL 27 ESTADOS', 'VIAJAR PELO BRASIL', '#065f46', '#fde047', maxAniso),
      })
    );
    archTop.position.set(0, 6.8, 0);
    travelGroup.add(leftPillar, rightPillar, archTop);
    travelGroup.position.set(0, 0, 44);
    this.worldGroup.add(travelGroup);

    this.addInteractable({
      id: 'zone-travel',
      zone: 'travel',
      title: 'Terminal Brasil 27 Estados',
      actionLabel: 'Viajar para Outro Estado do Brasil',
      x: 0,
      z: 39.5,
      radius: 4.0,
    });

    // 10. Instanced Regional Trees & Street Lamps across the State Campus
    const treePositions: [number, number, number][] = [];
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const r = 56 + (i % 4) * 9;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (Math.abs(x) < 10 && Math.abs(z) > 35) continue;
      treePositions.push([x, z, 0.85 + (i % 4) * 0.14]);
    }
    // Inner decorative boulevard trees
    [
      [-12, 22, 0.95],
      [12, 22, 1.0],
      [-12, -10, 0.9],
      [12, -10, 0.95],
      [-48, -18, 1.05],
      [56, -16, 1.05],
    ].forEach(([x, z, s]) => treePositions.push([x, z, s]));

    const trunkMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.38, 4.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 }),
      treePositions.length
    );
    const canopyGeo =
      state.region === 'Sul'
        ? new THREE.ConeGeometry(2.4, 3.8, 8)
        : new THREE.DodecahedronGeometry(2.1, 1);
    const canopyColor =
      state.region === 'Centro-Oeste' ? 0xeab308 : state.region === 'Nordeste' ? 0x16a34a : 0x15803d;
    const canopyMesh = new THREE.InstancedMesh(
      canopyGeo,
      new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.82 }),
      treePositions.length
    );

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    treePositions.forEach(([x, z, sc], i) => {
      dummy.position.set(x, 2.3 * sc, z);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, (state.region === 'Sul' ? 5.6 : 5.0) * sc, z);
      dummy.updateMatrix();
      canopyMesh.setMatrixAt(i, dummy.matrix);
      tint.setHex(canopyColor).offsetHSL(0, 0, ((i % 5) - 2) * 0.03);
      canopyMesh.setColorAt(i, tint);
    });
    trunkMesh.castShadow = true;
    canopyMesh.castShadow = true;
    trunkMesh.computeBoundingSphere();
    canopyMesh.computeBoundingSphere();
    this.worldGroup.add(trunkMesh, canopyMesh);
  }

  private addInteractable(item: WorldInteractable) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 28),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(item.x, 0.045, item.z);
    this.worldGroup.add(ring);
    this.beaconRings.push(ring);
    this.interactables.push({ ...item, markerMesh: ring });
  }

  private findNearbyInteractable(): OpenWorldNearbyTarget | null {
    let best: WorldInteractable | null = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const d = Math.hypot(this.playerPos.x - item.x, this.playerPos.z - item.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    if (!best) return null;
    return {
      id: best.id,
      zone: best.zone,
      title: best.title,
      actionLabel: best.actionLabel,
      clubId: best.clubId,
      npcName: best.npcName,
      npcRole: best.npcRole,
    };
  }

  private getCurrentZoneLabel(): string {
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    if (z < -12 && Math.abs(x) < 16) return `Entrada do ${this.activeClub.stadium}`;
    if (x > 16 && Math.abs(z - 4) < 16) return `Campo de Treino · ${this.stateInfo.code}`;
    if (x < -16 && Math.abs(z - 4) < 18) return `Praça dos Clubes de ${this.stateInfo.name}`;
    if (z > 28) return 'Terminal Brasil 27 Estados';
    return `${this.stateInfo.capital} · ${this.stateInfo.name} (${this.stateInfo.code})`;
  }

  private emitSnapshot(force = false) {
    const now = performance.now();
    if (!force && now - this.lastSnapEmit < 160) return;
    this.lastSnapEmit = now;
    this.onSnapshot({
      playerX: Number(this.playerPos.x.toFixed(1)),
      playerZ: Number(this.playerPos.z.toFixed(1)),
      trainingGoals: this.trainingGoals,
      shotsTaken: this.shotsTaken,
      nearbyTarget: this.findNearbyInteractable(),
      currentZoneLabel: this.getCurrentZoneLabel(),
    });
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.inputSuspended) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.heldKeys.add(e.code);
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.kickBall();
    } else if (e.code === 'KeyE') {
      this.triggerNearbyInteract();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.isDraggingCam = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.14, 0.92);
  };

  private handlePointerUp = () => {
    this.isDraggingCam = false;
  };

  private handleWheel = (e: WheelEvent) => {
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.008, 5.5, 20);
  };

  private stepSimulation(dt: number, elapsed: number) {
    // 1. Player Movement (camera-relative WASD + Virtual Stick)
    let inX = this.virtualInput.x;
    let inZ = this.virtualInput.z;
    if (!this.inputSuspended) {
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inX -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inX += 1;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inZ -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inZ += 1;
    }

    const len = Math.hypot(inX, inZ);
    const sprinting =
      this.virtualInput.sprint ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight');
    const maxSpeed = sprinting ? 14.5 : 8.8;

    if (len > 0.05) {
      const nx = inX / len;
      const nz = inZ / len;
      // Rotate movement relative to camera yaw
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldX = nx * cosY + nz * sinY;
      const worldZ = -nx * sinY + nz * cosY;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, worldX * maxSpeed, 11, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, worldZ * maxSpeed, 11, dt);
      this.playerFacing = Math.atan2(worldX, worldZ);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 12, dt);
    }

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -52, 54);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, -22, 46);

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerFacing;

    const moveSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.kickAnimTimer > 0) {
      this.kickAnimTimer = Math.max(0, this.kickAnimTimer - dt);
    }
    if (moveSpd > 0.4) {
      this.walkPhase += dt * (4.2 + moveSpd * 1.15);
    }
    animateArticulatedCharacter(this.playerRig, {
      dt,
      elapsed,
      speed: moveSpd,
      gaitPhase: this.walkPhase,
      mode: this.kickAnimTimer > 0 ? 'kick' : moveSpd > 0.4 ? 'run' : 'idle',
      kickProgress: this.kickAnimTimer > 0 ? 1 - this.kickAnimTimer / 0.4 : 0,
      preferredFoot: this.customPlayer?.preferredFoot ?? 'Direito',
      runningStyle: this.customPlayer?.runningStyle ?? 'explosivo',
      shootingStyle: this.customPlayer?.shootingStyle ?? 'colocado',
    });
    if (this.playerRig.clothUniforms) {
      const cu = this.playerRig.clothUniforms;
      cu.uClothTime.value = elapsed;
      cu.uClothSpeed.value = THREE.MathUtils.clamp(moveSpd / 9.2, 0, 1.25);
      cu.uClothImpact.value = this.kickAnimTimer > 0 ? 0.55 : 0;
    }

    // 2. Open World Ball Physics & Training Goal Detection
    if (this.goalResetTimer > 0) {
      this.goalResetTimer -= dt;
      if (this.goalResetTimer <= 0) {
        this.ballPos.set(25, 0.24, 4);
        this.ballVel.set(0, 0, 0);
      }
    }

    const dBall = Math.hypot(this.ballPos.x - this.playerPos.x, this.ballPos.z - this.playerPos.z);
    if (dBall < 0.95 && this.ballPos.y < 1.1) {
      const fx = Math.sin(this.playerFacing);
      const fz = Math.cos(this.playerFacing);
      const dribbleSpd = Math.max(4.5, moveSpd * 1.15);
      this.ballPos.x = this.playerPos.x + fx * 0.75;
      this.ballPos.z = this.playerPos.z + fz * 0.75;
      this.ballVel.x = fx * dribbleSpd;
      this.ballVel.z = fz * dribbleSpd;
    }

    this.ballVel.y -= 18 * dt;
    this.ballPos.addScaledVector(this.ballVel, dt);
    if (this.ballPos.y < 0.24) {
      this.ballPos.y = 0.24;
      this.ballVel.y = Math.abs(this.ballVel.y) > 1.2 ? -this.ballVel.y * 0.55 : 0;
      this.ballVel.x *= Math.pow(0.28, dt);
      this.ballVel.z *= Math.pow(0.28, dt);
    }
    this.ballPos.x = THREE.MathUtils.clamp(this.ballPos.x, -50, 52.5);
    this.ballPos.z = THREE.MathUtils.clamp(this.ballPos.z, -20, 44);
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.z -= this.ballVel.x * dt * 2.2;
    this.ballMesh.rotation.x += this.ballVel.z * dt * 2.2;

    // Training Pitch goalposts at x = 35 ± 16.1 => x = 18.9 or x = 51.1, z within 4 ± 3.2 (0.8..7.2)
    if (
      this.goalResetTimer <= 0 &&
      this.ballPos.y < 2.5 &&
      Math.abs(this.ballPos.z - 4) < 3.1 &&
      (this.ballPos.x > 51.0 || this.ballPos.x < 18.9)
    ) {
      this.trainingGoals++;
      this.goalResetTimer = 1.6;
      this.ballVel.multiplyScalar(0.25);
      audioSynth.playWhistle();
      this.emitSnapshot(true);
    }

    // 3. Subtle Beacon & NPC Idle Animation
    this.beaconRings.forEach((ring, idx) => {
      const s = 1 + Math.sin(elapsed * 2.4 + idx) * 0.08;
      ring.scale.set(s, s, 1);
    });
    this.animatedNpcList.forEach((npc) => {
      npc.group.lookAt(this.playerPos.x, npc.group.position.y, this.playerPos.z);
      if (npc.rig && npc.isCoach) {
        animateArticulatedCharacter(npc.rig, {
          dt,
          elapsed: elapsed + npc.phase,
          speed: 0,
          gaitPhase: 0,
          mode: 'coach_sideline',
          sidelineStyle: 'motivador',
        });
      } else {
        npc.group.position.y = Math.abs(Math.sin(elapsed * 1.8 + npc.phase)) * 0.04;
      }
    });

    // 4. Smooth Third-Person Damped Follow Camera
    _camTarget.set(this.playerPos.x, 1.55, this.playerPos.z);
    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance + 1.2;
    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      vertDist,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist
    );

    const dampFactor = 1 - Math.exp(-9 * dt);
    this.camera.position.lerp(_desiredCamPos, dampFactor);
    _vec3A.copy(_camTarget);
    _vec3B.copy(this.camera.position);
    this.camera.lookAt(_vec3A);

    this.emitSnapshot(false);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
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
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.getElapsedTime();
      this.stepSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('wheel', this.handleWheel);

    this.disposeObject(this.scene);
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

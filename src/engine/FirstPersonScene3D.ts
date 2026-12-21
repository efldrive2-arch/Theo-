import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import { getClubKitColors } from '../data/clubCulture';
import {
  Club,
  CustomCoachProfile,
  FirstPersonSceneMode,
  SquadPlayer,
} from '../types/football';
import {
  animateArticulatedCharacter,
  buildCoachRig,
  buildPlayerRig,
  PlayerRig,
} from './playerMeshBuilder';
import { createContactShadowTexture } from './proceduralTextures';

export type FirstPersonTravelStage = 'boarding' | 'enroute';

export interface FirstPersonSceneConfig {
  mode: FirstPersonSceneMode;
  travelStage?: FirstPersonTravelStage;
  club: Club;
  opponentClub?: Club | null;
  playerName: string;
  playerSkinTone?: string;
  playerNumber?: number;
  homeGoals?: number;
  awayGoals?: number;
  isUserHome?: boolean;
  originLabel?: string;
  destinationLabel?: string;
  ticketCode?: string;
  passportNumber?: string;
  birthCountryName?: string;
  sportsNationalityName?: string;
  coachName?: string;
  competitionName?: string;
}

interface AnimatedActor {
  rig: PlayerRig;
  mode:
    | 'seated_plane'
    | 'seated_bus'
    | 'tunnel_walk'
    | 'locker_listen'
    | 'locker_drink'
    | 'locker_celebrate'
    | 'locker_disappointed'
    | 'coach_tactics'
    | 'coach_angry'
    | 'coach_calm';
  phaseOffset: number;
  basePos: THREE.Vector3;
  baseYaw: number;
  walkForwardRange?: number;
}

interface ScrollingProp {
  mesh: THREE.Object3D;
  speed: number;
  resetZ: number;
  minZ: number;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class FirstPersonScene3D {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sceneGroup = new THREE.Group();
  private fpHandsGroup = new THREE.Group();
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private shadowTex: THREE.Texture;

  private config: FirstPersonSceneConfig;
  private isSoftwareGl = false;
  private disposed = false;
  private rafId: number | null = null;
  private softTimerId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;

  private actors: AnimatedActor[] = [];
  private scrollingProps: ScrollingProp[] = [];
  private disposableTextures: THREE.Texture[] = [];

  // Look-around camera orientation (radians)
  private targetYaw = 0;
  private targetPitch = -0.04;
  private currentYaw = 0;
  private currentPitch = -0.04;
  private baseEyePos = new THREE.Vector3(0, 1.32, 0);
  private currentEyePos = new THREE.Vector3(0, 1.32, 0);
  private seatEyePos = new THREE.Vector3(-0.56, 1.32, 0.65);
  private heldKeys = new Set<string>();

  private resizeObserver: ResizeObserver | null = null;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement, config: FirstPersonSceneConfig) {
    this.container = container;
    this.config = config;
    this.shadowTex = createContactShadowTexture();
    this.disposableTextures.push(this.shadowTex);

    this.onKeyDownBound = (e) => this.heldKeys.add(e.code);
    this.onKeyUpBound = (e) => this.heldKeys.delete(e.code);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);

    this.initRenderer();
    this.buildActiveScene();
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

  private initRenderer() {
    this.isSoftwareGl = this.detectSoftwareGl();
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.04, 180);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.camera.add(this.fpHandsGroup);
    this.scene.add(this.sceneGroup);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const cw = Math.max(1, this.container.clientWidth);
      const ch = Math.max(1, this.container.clientHeight);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(cw, ch);
    });
    this.resizeObserver.observe(this.container);
  }

  public setMode(mode: FirstPersonSceneMode) {
    if (this.config.mode === mode) return;
    this.config = { ...this.config, mode };
    this.buildActiveScene();
  }

  public setTravelStage(stage: FirstPersonTravelStage) {
    if (this.config.travelStage === stage) return;
    this.config = { ...this.config, travelStage: stage };
    if (this.config.mode === 'airplane' || this.config.mode === 'bus') {
      if (stage === 'enroute') {
        this.baseEyePos.copy(this.seatEyePos);
      } else {
        this.elapsed = 0;
        if (this.config.mode === 'airplane') {
          this.baseEyePos.set(0.02, 1.56, 5.25);
        } else {
          this.baseEyePos.set(0.75, 1.48, 4.35);
        }
      }
      if (this.isSoftwareGl) {
        this.currentEyePos.copy(this.baseEyePos);
      }
    }
  }

  public updateLookDelta(dxPixels: number, dyPixels: number) {
    this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - dxPixels * 0.0046, -2.05, 2.05);
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dyPixels * 0.0036, -0.68, 0.72);
  }

  public resetLook() {
    this.targetYaw = 0;
    this.targetPitch = -0.05;
  }

  private clearSceneContents() {
    this.actors = [];
    this.scrollingProps = [];

    const disposeGroup = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.bumpMap?.dispose();
            std.normalMap?.dispose();
            std.roughnessMap?.dispose();
            m.dispose();
          });
        }
      });
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    };

    disposeGroup(this.sceneGroup);
    disposeGroup(this.fpHandsGroup);
  }

  private pickTeammates(count: number): SquadPlayer[] {
    const club = this.config.club;
    const base = club.squad.length > 0 ? club.squad : CLUBS[0].squad;
    const out: SquadPlayer[] = [];
    for (let i = 0; i < count; i++) {
      const p = base[(i + 1) % base.length];
      out.push({
        ...p,
        // Ensure distinct faces & outfits without requiring remote CORS photos
        playerPhotoUrl: undefined,
        photoUrl: undefined,
      });
    }
    return out;
  }

  private buildClubCoach(): CustomCoachProfile {
    const c = this.config.club;
    return {
      name: this.config.coachName ?? `Técnico ${c.shortName}`,
      nationalityState: c.state || 'SP',
      skinTone: '#b57b52',
      hairColor: '#1f2937',
      hairStyle: 'short',
      beardStyle: 'stubble',
      heightCm: 178,
      buildType: 'atletico',
      outfit: this.config.mode === 'locker_fulltime' ? 'social_esportivo' : 'agasalho_clube',
      suitColor: c.colors.primary || '#1e293b',
      accentColor: c.colors.accent || '#fbbf24',
      glasses: false,
      cap: false,
      sidelineStyle: 'motivador',
      preferredFormation: '4-3-3',
    };
  }

  private buildFirstPersonHands(mode: FirstPersonSceneMode) {
    const club = this.config.club;
    const colors = getClubKitColors(club, 'home');
    const isTravel = mode === 'airplane' || mode === 'bus';
    const skinHex = this.config.playerSkinTone || '#b57b52';

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.5 });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: isTravel ? colors.primary : colors.primary,
      roughness: 0.68,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: colors.secondary,
      roughness: 0.65,
    });

    const addArm = (side: -1 | 1, forwardZ: number, dropY: number, tiltX: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.23, dropY, forwardZ);
      arm.rotation.set(tiltX, -side * 0.22, side * 0.14);

      if (isTravel) {
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.052, 0.34, 12),
          sleeveMat
        );
        sleeve.rotation.x = Math.PI / 2;
        sleeve.position.z = 0.09;
        arm.add(sleeve);

        const cuff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, 0.032, 12),
          cuffMat
        );
        cuff.rotation.x = Math.PI / 2;
        cuff.position.z = -0.08;
        arm.add(cuff);

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, 0.012, 0.24),
          cuffMat
        );
        stripe.position.set(side * 0.043, 0.024, 0.08);
        arm.add(stripe);
      } else {
        const forearm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.044, 0.28, 12),
          skinMat
        );
        forearm.rotation.x = Math.PI / 2;
        forearm.position.z = 0.06;
        arm.add(forearm);

        const shortSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.049, 0.055, 0.14, 12),
          sleeveMat
        );
        shortSleeve.rotation.x = Math.PI / 2;
        shortSleeve.position.z = 0.22;
        arm.add(shortSleeve);
      }

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.034, 0.095), skinMat);
      hand.position.set(0, -0.004, -0.13);
      arm.add(hand);

      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.048), skinMat);
      thumb.position.set(-side * 0.038, 0.006, -0.115);
      arm.add(thumb);

      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.035, 4, 6), skinMat);
        finger.rotation.x = Math.PI / 2.3;
        finger.position.set(side * (-0.024 + f * 0.016), -0.01, -0.185);
        arm.add(finger);
      }

      this.fpHandsGroup.add(arm);
      return arm;
    };

    if (mode === 'airplane' || mode === 'bus') {
      addArm(-1, -0.31, -0.25, -0.22);
      const rightArm = addArm(1, -0.32, -0.23, -0.16);

      // Hold Athlete Passport Booklet in Left Hand + Ticket Card in Right Hand
      const passportTex = makeCanvasTexture(256, 360, (ctx, w, h) => {
        ctx.fillStyle = '#0c2340';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 8;
        ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PASSAPORTE', w / 2, 72);
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('ATLETA FIFA / MUNDIAL 26', w / 2, 102);
        ctx.beginPath();
        ctx.arc(w / 2, 190, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 20px monospace';
        ctx.fillText(this.config.passportNumber ?? 'IDN-2026', w / 2, 275);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '15px sans-serif';
        ctx.fillText((this.config.birthCountryName ?? 'BRASIL').toUpperCase(), w / 2, 312);
      });
      this.disposableTextures.push(passportTex);
      const passportMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.014, 0.132),
        new THREE.MeshStandardMaterial({ map: passportTex, roughness: 0.45 })
      );
      passportMesh.position.set(-0.19, -0.18, -0.43);
      passportMesh.rotation.set(0.45, 0.25, -0.1);
      this.fpHandsGroup.add(passportMesh);

      const ticketTex = makeCanvasTexture(320, 160, (ctx, w, h) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = mode === 'airplane' ? '#0284c7' : '#059669';
        ctx.fillRect(0, 0, w, 38);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(
          mode === 'airplane' ? 'PASSAGEM AÉREA · MUNDIAL 26' : 'PASSAGEM RODOVIÁRIA · DELEGAÇÃO',
          14,
          25
        );
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(this.config.ticketCode ?? (mode === 'airplane' ? 'FLT-2026' : 'BUS-2026'), 14, 72);
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(
          `${this.config.originLabel ?? club.city} → ${this.config.destinationLabel ?? 'Estádio'}`,
          14,
          104
        );
        ctx.fillStyle = '#475569';
        ctx.font = '13px sans-serif';
        ctx.fillText(`ATLETA: ${this.config.playerName.toUpperCase()}`, 14, 134);
      });
      this.disposableTextures.push(ticketTex);
      const ticketMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, 0.004, 0.075),
        new THREE.MeshStandardMaterial({ map: ticketTex, roughness: 0.5 })
      );
      ticketMesh.position.set(0.16, -0.17, -0.44);
      ticketMesh.rotation.set(0.55, -0.2, 0.08);
      rightArm.position.y -= 0.01;
      this.fpHandsGroup.add(ticketMesh);
    } else if (mode === 'locker_halftime') {
      addArm(-1, -0.34, -0.3, -0.32);
      addArm(1, -0.34, -0.27, -0.24);
      // Isotonic bottle in right hand
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.25, metalness: 0.08 })
      );
      bottle.position.set(0.2, -0.18, -0.45);
      bottle.rotation.set(0.25, 0, -0.12);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.03, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
      );
      cap.position.set(0.2, -0.095, -0.47);
      this.fpHandsGroup.add(bottle, cap);
    } else {
      // Tunnel walk or fulltime celebration/reflection forearms
      addArm(-1, -0.35, -0.34, -0.28);
      addArm(1, -0.35, -0.34, -0.28);
    }
  }

  private buildActiveScene() {
    this.clearSceneContents();
    this.elapsed = 0;
    this.targetYaw = 0;
    this.targetPitch = -0.04;
    this.currentYaw = 0;
    this.currentPitch = -0.04;

    const mode = this.config.mode;
    if (mode === 'airplane') {
      this.buildAirplaneScene();
    } else if (mode === 'bus') {
      this.buildBusScene();
    } else if (mode === 'tunnel') {
      this.buildTunnelScene();
    } else {
      this.buildLockerRoomScene(mode === 'locker_fulltime');
    }

    this.buildFirstPersonHands(mode);
    this.currentEyePos.copy(this.baseEyePos);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildAirplaneScene() {
    const club = this.config.club;
    const colors = getClubKitColors(club, 'home');
    const isBoarding = this.config.travelStage === 'boarding';
    this.scene.background = new THREE.Color('#60a5fa');
    this.scene.fog = new THREE.Fog('#93c5fd', 22, 95);
    this.seatEyePos.set(-0.56, 1.32, 0.65);
    this.baseEyePos.copy(
      isBoarding ? new THREE.Vector3(0.02, 1.56, 5.25) : this.seatEyePos
    );

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.15);
    const cabinSpot1 = new THREE.PointLight('#fff7ed', 2.8, 12);
    cabinSpot1.position.set(0, 2.2, 1.5);
    const cabinSpot2 = new THREE.PointLight('#bae6fd', 2.4, 12);
    cabinSpot2.position.set(0, 2.2, -2.5);
    const sunOutside = new THREE.DirectionalLight('#fffbeb', 2.1);
    sunOutside.position.set(-14, 10, -4);
    this.sceneGroup.add(hemi, cabinSpot1, cabinSpot2, sunOutside);

    // Exterior Sky Clouds streaming past the charter aircraft
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      metalness: 0,
    });
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cloudGroup = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + (b % 2) * 0.7, 10, 8), cloudMat);
        puff.scale.set(1.8, 0.75, 1.2);
        puff.position.set(b * 1.4 - 1.4, (b % 2) * 0.35, 0);
        cloudGroup.add(puff);
      }
      cloudGroup.position.set(side * (9 + (i % 4) * 3.5), -1.8 + (i % 5) * 1.1, -24 + i * 3.2);
      this.sceneGroup.add(cloudGroup);
      this.scrollingProps.push({
        mesh: cloudGroup,
        speed: 7.5,
        minZ: -32,
        resetZ: 28,
      });
    }

    // Cabin Floor & Carpeted Aisle
    const floorMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 15), floorMat);
    floor.position.set(0, -0.07, -2);
    this.sceneGroup.add(floor);

    const aisleCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 14.5),
      new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.9 })
    );
    aisleCarpet.rotation.x = -Math.PI / 2;
    aisleCarpet.position.set(0, 0.005, -2);
    this.sceneGroup.add(aisleCarpet);

    // Cabin Fuselage Side Walls + Illuminated Oval Windows
    const wallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35 });
    const skyGlowMat = new THREE.MeshBasicMaterial({ color: '#bae6fd' });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 15), wallMat);
    leftWall.position.set(-1.68, 1.18, -2);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 15), wallMat);
    rightWall.position.set(1.68, 1.18, -2);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 15), wallMat);
    ceiling.position.set(0, 2.42, -2);
    this.sceneGroup.add(leftWall, rightWall, ceiling);

    // Overhead bins & cabin LED mood strips
    const binMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 });
    const ledMat = new THREE.MeshBasicMaterial({ color: colors.accent || '#38bdf8' });
    [-1.12, 1.12].forEach((bx) => {
      const bin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 14.2), binMat);
      bin.position.set(bx, 2.12, -2);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 14.2), ledMat);
      led.position.set(bx > 0 ? bx - 0.48 : bx + 0.48, 1.9, -2);
      this.sceneGroup.add(bin, led);
    });

    // Oval Windows along both fuselage sides
    for (let wz = 3.2; wz >= -7.8; wz -= 1.35) {
      [-1.59, 1.59].forEach((wx) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.34), frameMat);
        frame.position.set(wx, 1.26, wz);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.26), skyGlowMat);
        glass.position.set(wx, 1.26, wz);
        this.sceneGroup.add(frame, glass);
      });
    }

    // Cabin Bulkhead Screen ("VOO FRETADO · DELEGAÇÃO OFICIAL")
    const opp = this.config.opponentClub;
    const compTitle = (this.config.competitionName ?? 'MUNDIAL 26').toUpperCase();
    const screenTex = makeCanvasTexture(512, 220, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = colors.primary;
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `VOO ${club.shortName.toUpperCase()}${opp ? ` vs ${opp.shortName.toUpperCase()}` : ''} · ${compTitle}`,
        w / 2,
        30
      );
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(
        `${this.config.originLabel ?? club.city} ✈ ${this.config.destinationLabel ?? 'Sede Internacional'}`,
        w / 2,
        108
      );
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '17px monospace';
      ctx.fillText(
        `ATLETA #${this.config.playerNumber ?? 10} ${this.config.playerName.toUpperCase()} · PASSAPORTE ${this.config.passportNumber ?? 'OK'}`,
        w / 2,
        166
      );
    });
    this.disposableTextures.push(screenTex);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.16), wallMat);
    frontWall.position.set(0, 1.2, -8.5);
    const cabinScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.65),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    cabinScreen.position.set(0, 1.65, -8.4);
    this.sceneGroup.add(frontWall, cabinScreen);

    // Seatback personal screen directly in front of the player
    const seatScreenTex = makeCanvasTexture(320, 180, (ctx, w, h) => {
      ctx.fillStyle = '#09111c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = colors.primary;
      ctx.fillRect(0, 0, w, 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(compTitle, w / 2, 23);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`#${this.config.playerNumber ?? 10} ${this.config.playerName.toUpperCase()}`, w / 2, 84);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px monospace';
      ctx.fillText(this.config.ticketCode ?? 'VOO OFICIAL', w / 2, 128);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('EM RUMO AO ESTÁDIO', w / 2, 158);
    });
    this.disposableTextures.push(seatScreenTex);
    const seatScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.16),
      new THREE.MeshBasicMaterial({ map: seatScreenTex })
    );
    seatScreen.position.set(-0.58, 1.03, -0.08);
    seatScreen.rotation.x = -0.14;
    this.sceneGroup.add(seatScreen);

    // Executive Leather Seats + Seated Tracksuit Teammates
    const seatLeather = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.42 });
    const seatTrim = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.55 });
    const rowZs = [1.4, -0.35, -2.1, -3.85, -5.6];
    const seatXs = [-1.18, -0.58, 0.58, 1.18];

    rowZs.forEach((rz) => {
      seatXs.forEach((sx) => {
        const seatGroup = new THREE.Group();
        seatGroup.position.set(sx, 0, rz);
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), seatLeather);
        cushion.position.set(0, 0.44, 0);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.12), seatLeather);
        back.position.set(0, 0.86, 0.2);
        back.rotation.x = 0.08;
        const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.13), seatTrim);
        headrest.position.set(0, 1.28, 0.22);
        seatGroup.add(cushion, back, headrest);
        this.sceneGroup.add(seatGroup);
      });
    });

    const teammates = this.pickTeammates(8);
    const playerSeatSlots: [number, number][] = [
      [-1.18, 1.4], // beside user
      [0.58, 1.4],
      [1.18, 1.4],
      [-1.18, -0.35],
      [-0.58, -0.35],
      [0.58, -0.35],
      [1.18, -2.1],
      [-0.58, -2.1],
    ];

    teammates.forEach((tm, idx) => {
      const [sx, sz] = playerSeatSlots[idx];
      const rig = buildPlayerRig(tm, colors, this.shadowTex, 1, !this.isSoftwareGl, {
        club,
        kitChoice: 'home',
        outfitMode: 'tracksuit',
      });
      rig.root.position.set(sx, 0.05, sz + 0.05);
      rig.root.rotation.y = Math.PI;
      this.sceneGroup.add(rig.root);
      this.actors.push({
        rig,
        mode: 'seated_plane',
        phaseOffset: idx * 1.15,
        basePos: rig.root.position.clone(),
        baseYaw: Math.PI,
      });
    });

    // Jetway Boarding Bridge, Open Cabin Galley Door, Flight Attendant & Wing Outside
    const jetwayFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.14, 4.4),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.82 })
    );
    jetwayFloor.position.set(0.38, -0.07, 4.8);
    const jetwayWallR = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.35, 4.4),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 })
    );
    jetwayWallR.position.set(1.48, 1.16, 4.8);
    const jetwayWallL = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.0, 4.4),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 })
    );
    jetwayWallL.position.set(-0.75, 0.5, 4.8);
    const jetwayGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.25, 4.4),
      new THREE.MeshPhysicalMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.28,
        roughness: 0.12,
      })
    );
    jetwayGlass.position.set(-0.75, 1.62, 4.8);
    const jetwayRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.14, 4.4),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 })
    );
    jetwayRoof.position.set(0.38, 2.38, 4.8);

    // Boarding Gate Digital Monitor in Jetway
    const gateTex = makeCanvasTexture(360, 160, (ctx, w, h) => {
      ctx.fillStyle = '#091422';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, w, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PORTÃO INTERNACIONAL · EMBARQUE', w / 2, 27);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(this.config.ticketCode ?? 'VOO-MUNDIAL-26', w / 2, 86);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`${club.shortName.toUpperCase()} · DELEGAÇÃO`, w / 2, 130);
    });
    this.disposableTextures.push(gateTex);
    const gateDisplay = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.36, 0.06),
      new THREE.MeshBasicMaterial({ map: gateTex })
    );
    gateDisplay.position.set(0.85, 1.82, 3.65);

    // Team Kit Duffel Bags in Galley Entrance
    const bagMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.7 });
    const bag1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.62), bagMat);
    bag1.position.set(1.12, 0.14, 2.72);
    const bag2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.56), bagMat);
    bag2.position.set(1.1, 0.4, 2.75);

    // Aircraft Wing Visible Through Left Cabin Windows
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.14, 2.6),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3, metalness: 0.55 })
    );
    wing.position.set(-5.4, 0.52, -1.8);
    wing.rotation.y = 0.22;

    // Flight Attendant / Crew Welcoming at Cabin Door
    const crewProfile: CustomCoachProfile = {
      name: 'Comissário de Bordo',
      nationalityState: 'SP',
      skinTone: '#d9a07b',
      hairColor: '#1f2937',
      hairStyle: 'short',
      beardStyle: 'none',
      heightCm: 176,
      buildType: 'esguio',
      outfit: 'terno_executivo',
      suitColor: '#0f172a',
      accentColor: '#38bdf8',
      glasses: false,
      cap: false,
      sidelineStyle: 'elegante',
      preferredFormation: '4-3-3',
    };
    const crewRig = buildCoachRig(crewProfile, colors, this.shadowTex, !this.isSoftwareGl);
    crewRig.root.position.set(0.72, 0, 2.95);
    crewRig.root.rotation.y = -0.35;
    this.actors.push({
      rig: crewRig,
      mode: 'coach_calm',
      phaseOffset: 0.4,
      basePos: crewRig.root.position.clone(),
      baseYaw: -0.35,
    });

    this.sceneGroup.add(
      jetwayFloor,
      jetwayWallR,
      jetwayWallL,
      jetwayGlass,
      jetwayRoof,
      gateDisplay,
      bag1,
      bag2,
      wing,
      crewRig.root
    );
  }

  private buildBusScene() {
    const club = this.config.club;
    const colors = getClubKitColors(club, 'home');
    const isBoarding = this.config.travelStage === 'boarding';
    this.scene.background = new THREE.Color('#0b1528');
    this.scene.fog = new THREE.Fog('#0b1528', 18, 90);
    this.seatEyePos.set(-0.62, 1.38, 0.9);
    this.baseEyePos.copy(
      isBoarding ? new THREE.Vector3(0.75, 1.48, 4.35) : this.seatEyePos
    );

    const hemi = new THREE.HemisphereLight('#60a5fa', '#0f172a', 0.95);
    const interiorLight1 = new THREE.PointLight('#fef3c7', 2.2, 12);
    interiorLight1.position.set(0, 2.25, 1.0);
    const interiorLight2 = new THREE.PointLight('#38bdf8', 2.0, 12);
    interiorLight2.position.set(0, 2.25, -3.2);
    this.sceneGroup.add(hemi, interiorLight1, interiorLight2);

    // Moving Night Highway & Streetlamps Outside Bus
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 120),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.65, -20);
    this.sceneGroup.add(road);

    const lampPostMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    for (let i = 0; i < 14; i++) {
      [-4.2, 4.2].forEach((lx) => {
        const postGrp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), lampPostMat);
        pole.position.y = 1.65;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.25), lampGlowMat);
        head.position.set(lx > 0 ? -0.25 : 0.25, 3.9, 0);
        postGrp.add(pole, head);
        postGrp.position.set(lx, 0, -45 + i * 7.5);
        this.sceneGroup.add(postGrp);
        this.scrollingProps.push({
          mesh: postGrp,
          speed: 18,
          minZ: -55,
          resetZ: 30,
        });
      });
    }

    // Distant Illuminated Stadium Ahead
    const stadiumTower = new THREE.Mesh(
      new THREE.BoxGeometry(10, 4.2, 3),
      new THREE.MeshBasicMaterial({ color: '#1e293b' })
    );
    stadiumTower.position.set(0, 2.4, -68);
    const floodlightGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.4),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    floodlightGlow.position.set(0, 4.4, -66.4);
    this.sceneGroup.add(stadiumTower, floodlightGlow);

    // Bus Cabin Floor, Walls, Roof & Panoramic Windshield
    const floorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
    const busFloor = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 13), floorMat);
    busFloor.position.set(0, -0.07, -1.5);
    this.sceneGroup.add(busFloor);

    const busAisle = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 12.2),
      new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.85 })
    );
    busAisle.rotation.x = -Math.PI / 2;
    busAisle.position.set(0, 0.005, -1.5);
    this.sceneGroup.add(busAisle);

    const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.16, 13), trimMat);
    roof.position.set(0, 2.38, -1.5);
    this.sceneGroup.add(roof);

    // Window Pillars + Lower Side Panels
    [-1.34, 1.34].forEach((wx) => {
      const lowerSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 13), trimMat);
      lowerSide.position.set(wx, 0.42, -1.5);
      const upperSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 13), trimMat);
      upperSide.position.set(wx, 2.18, -1.5);
      this.sceneGroup.add(lowerSide, upperSide);

      for (let pz = 3.5; pz >= -7.2; pz -= 1.8) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.14), trimMat);
        pillar.position.set(wx, 1.48, pz);
        this.sceneGroup.add(pillar);
      }
    });

    // Driver Dashboard & Steering Wheel up front
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 0.65), trimMat);
    dash.position.set(0, 0.4, -7.4);
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.025, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.4 })
    );
    wheel.position.set(-0.65, 0.92, -7.08);
    wheel.rotation.x = 0.6;
    this.sceneGroup.add(dash, wheel);

    // Front Bus Route Banner ("ÔNIBUS OFICIAL")
    const opp = this.config.opponentClub;
    const compTitle = (this.config.competitionName ?? 'ESTADUAL / NACIONAL').toUpperCase();
    const bannerTex = makeCanvasTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = '#09111e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = colors.primary;
      ctx.fillRect(0, 0, w, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `ÔNIBUS ${club.shortName.toUpperCase()}${opp ? ` vs ${opp.shortName.toUpperCase()}` : ''} · ${compTitle}`,
        w / 2,
        28
      );
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(
        `ROTA: ${this.config.originLabel ?? club.city} → ${this.config.destinationLabel ?? 'Estádio'}`,
        w / 2,
        92
      );
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '16px monospace';
      ctx.fillText(
        `ATLETA #${this.config.playerNumber ?? 10} ${this.config.playerName.toUpperCase()} · ${this.config.ticketCode ?? 'DELEGAÇÃO'}`,
        w / 2,
        134
      );
    });
    this.disposableTextures.push(bannerTex);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.46),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    banner.position.set(0, 2.02, -7.45);
    this.sceneGroup.add(banner);

    // Coach Bus Seats + Seated Teammates in Tracksuits
    const seatBodyMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55 });
    const seatHeadMat = new THREE.MeshStandardMaterial({ color: colors.secondary, roughness: 0.55 });
    const busRowZs = [1.5, -0.25, -2.0, -3.75, -5.5];
    const busSeatXs = [-0.95, -0.45, 0.45, 0.95];

    busRowZs.forEach((rz) => {
      busSeatXs.forEach((sx) => {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.46), seatBodyMat);
        cushion.position.set(sx, 0.44, rz);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.11), seatBodyMat);
        back.position.set(sx, 0.86, rz + 0.19);
        const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.12), seatHeadMat);
        headrest.position.set(sx, 1.28, rz + 0.21);
        this.sceneGroup.add(cushion, back, headrest);
      });
    });

    const teammates = this.pickTeammates(8);
    const busSlots: [number, number][] = [
      [-0.95, 1.5],
      [0.45, 1.5],
      [0.95, 1.5],
      [-0.95, -0.25],
      [-0.45, -0.25],
      [0.45, -0.25],
      [0.95, -2.0],
      [-0.45, -2.0],
    ];
    teammates.forEach((tm, idx) => {
      const [sx, sz] = busSlots[idx];
      const rig = buildPlayerRig(tm, colors, this.shadowTex, 1, !this.isSoftwareGl, {
        club,
        kitChoice: 'home',
        outfitMode: 'tracksuit',
      });
      rig.root.position.set(sx, 0.05, sz + 0.04);
      rig.root.rotation.y = Math.PI;
      this.sceneGroup.add(rig.root);
      this.actors.push({
        rig,
        mode: 'seated_bus',
        phaseOffset: idx * 1.1,
        basePos: rig.root.position.clone(),
        baseYaw: Math.PI,
      });
    });

    // CT / Concentração Boarding Ramp, Open Bus Door, Driver & Equipment Bags
    const rampFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.12, 3.6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 })
    );
    rampFloor.position.set(0.6, -0.14, 4.1);
    const archMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.45 });
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), archMat);
    archL.position.set(-0.4, 1.15, 5.2);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), archMat);
    archR.position.set(1.65, 1.15, 5.2);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.36, 0.2), archMat);
    archTop.position.set(0.62, 2.45, 5.2);

    const kitBagMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.72 });
    const kitBag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.65), kitBagMat);
    kitBag.position.set(0.88, 0.14, 2.45);

    const driverProfile: CustomCoachProfile = {
      name: 'Motorista da Delegação',
      nationalityState: 'SP',
      skinTone: '#8c5a3c',
      hairColor: '#18181b',
      hairStyle: 'short',
      beardStyle: 'stubble',
      heightCm: 175,
      buildType: 'atletico',
      outfit: 'terno_executivo',
      suitColor: '#0f172a',
      accentColor: colors.accent || '#fbbf24',
      glasses: false,
      cap: true,
      sidelineStyle: 'elegante',
      preferredFormation: '4-3-3',
    };
    const driverRig = buildCoachRig(driverProfile, colors, this.shadowTex, !this.isSoftwareGl);
    driverRig.root.position.set(-0.65, 0.05, -6.55);
    driverRig.root.rotation.y = Math.PI;
    this.actors.push({
      rig: driverRig,
      mode: 'seated_bus',
      phaseOffset: 0.3,
      basePos: driverRig.root.position.clone(),
      baseYaw: Math.PI,
    });

    this.sceneGroup.add(rampFloor, archL, archR, archTop, kitBag, driverRig.root);
  }

  private buildTunnelScene() {
    const club = this.config.club;
    const opp = this.config.opponentClub ?? CLUBS.find((c) => c.id !== club.id) ?? CLUBS[1];
    const colors = getClubKitColors(club, 'home');
    const oppColors = getClubKitColors(opp, 'away');

    this.scene.background = new THREE.Color('#091318');
    this.scene.fog = new THREE.Fog('#10261b', 18, 85);
    this.baseEyePos.set(0, 1.66, 2.8);

    const hemi = new THREE.HemisphereLight('#fde68a', '#14532d', 1.0);
    const pitchGlow = new THREE.DirectionalLight('#fef9c3', 2.4);
    pitchGlow.position.set(0, 14, -28);
    this.sceneGroup.add(hemi, pitchGlow);

    // Concrete Tunnel Floor & Red/Club Carpet Runner
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.2, 26),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.75 })
    );
    floor.position.set(0, -0.1, -6);
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 24),
      new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.85 })
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.01, -6);
    this.sceneGroup.add(floor, runner);

    // Tunnel Concrete Walls + Illuminated Sconces + Club Banner
    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 26), wallMat);
    leftWall.position.set(-2.7, 1.8, -6);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 26), wallMat);
    rightWall.position.set(2.7, 1.8, -6);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 26), wallMat);
    ceiling.position.set(0, 3.55, -6);
    this.sceneGroup.add(leftWall, rightWall, ceiling);

    const lightBarMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    for (let z = 3; z >= -16; z -= 3.2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.22), lightBarMat);
      strip.position.set(0, 3.4, z);
      const sconceL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.18), lightBarMat);
      sconceL.position.set(-2.52, 2.2, z);
      const sconceR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.18), lightBarMat);
      sconceR.position.set(2.52, 2.2, z);
      this.sceneGroup.add(strip, sconceL, sconceR);
    }

    // Tunnel Portal Banner above exit
    const portalTex = makeCanvasTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = '#09110e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = colors.accent || '#fbbf24';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${club.shortName} vs ${opp.shortName}`, w / 2, 68);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`ENTRADA EM CAMPO · ${club.stadium.toUpperCase()}`, w / 2, 112);
    });
    this.disposableTextures.push(portalTex);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.1),
      new THREE.MeshBasicMaterial({ map: portalTex })
    );
    banner.position.set(0, 2.75, -18.5);
    this.sceneGroup.add(banner);

    // Bright Green Pitch & Stadium Bowl Visible Beyond the Tunnel Exit!
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(68, 48),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.82 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.set(0, -0.02, -44);
    const farStand = new THREE.Mesh(
      new THREE.BoxGeometry(72, 18, 6),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 })
    );
    farStand.position.set(0, 9, -70);
    const floodLightWall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 3),
      new THREE.MeshBasicMaterial({ color: '#fefce8' })
    );
    floodLightWall.position.set(0, 20, -68);
    this.sceneGroup.add(pitch, farStand, floodLightWall);

    // Home Teammates + Opponent Line Walking Ahead in the Tunnel
    const teammates = this.pickTeammates(5);
    const oppPlayers = opp.squad.slice(0, 4);

    teammates.forEach((tm, idx) => {
      const rig = buildPlayerRig(tm, colors, this.shadowTex, 1, !this.isSoftwareGl, {
        club,
        kitChoice: 'home',
        outfitMode: 'match',
      });
      rig.root.position.set(-0.78, 0, -0.4 - idx * 2.1);
      rig.root.rotation.y = Math.PI;
      this.sceneGroup.add(rig.root);
      this.actors.push({
        rig,
        mode: 'tunnel_walk',
        phaseOffset: idx * 0.9,
        basePos: rig.root.position.clone(),
        baseYaw: Math.PI,
        walkForwardRange: 1.6,
      });
    });

    oppPlayers.forEach((op, idx) => {
      const rig = buildPlayerRig(
        { ...op, playerPhotoUrl: undefined, photoUrl: undefined },
        oppColors,
        this.shadowTex,
        1,
        !this.isSoftwareGl,
        { club: opp, kitChoice: 'away', outfitMode: 'match' }
      );
      rig.root.position.set(0.78, 0, -0.8 - idx * 2.1);
      rig.root.rotation.y = Math.PI;
      this.sceneGroup.add(rig.root);
      this.actors.push({
        rig,
        mode: 'tunnel_walk',
        phaseOffset: idx * 0.9 + 0.4,
        basePos: rig.root.position.clone(),
        baseYaw: Math.PI,
        walkForwardRange: 1.6,
      });
    });
  }

  private buildLockerRoomScene(isFulltime: boolean) {
    const club = this.config.club;
    const opp = this.config.opponentClub ?? CLUBS_BY_ID[club.id] ?? CLUBS[1];
    const colors = getClubKitColors(club, 'home');
    const homeGoals = this.config.homeGoals ?? 1;
    const awayGoals = this.config.awayGoals ?? 0;
    const isHome = this.config.isUserHome ?? true;
    const userGoals = isHome ? homeGoals : awayGoals;
    const oppGoals = isHome ? awayGoals : homeGoals;
    const isWin = userGoals > oppGoals;
    const isLoss = userGoals < oppGoals;

    this.scene.background = new THREE.Color('#0d161b');
    this.scene.fog = new THREE.Fog('#0d161b', 14, 42);
    this.baseEyePos.set(0, 1.32, 2.35);

    const hemi = new THREE.HemisphereLight('#f8fafc', '#0f172a', 1.1);
    const centerLight = new THREE.PointLight('#fffbeb', 3.4, 18);
    centerLight.position.set(0, 3.1, -0.6);
    const boardLight = new THREE.PointLight('#bae6fd', 2.2, 12);
    boardLight.position.set(0, 2.6, -3.2);
    this.sceneGroup.add(hemi, centerLight, boardLight);

    // Dressing Room Floor, Walls & Ceiling
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 11),
      new THREE.MeshStandardMaterial({ color: '#18242b', roughness: 0.72 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.sceneGroup.add(floor);

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 5.4),
      new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.9 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.008, -0.4);
    this.sceneGroup.add(rug);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 0.2), wallMat);
    backWall.position.set(0, 1.8, -4.6);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 11), wallMat);
    leftWall.position.set(-4.6, 1.8, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 11), wallMat);
    rightWall.position.set(4.6, 1.8, 0);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 11), wallMat);
    ceiling.position.set(0, 3.6, 0);
    this.sceneGroup.add(backWall, leftWall, rightWall, ceiling);

    // Numbered Player Lockers & Benches Along Both Side Walls
    const woodMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.52 });
    const benchMat = new THREE.MeshStandardMaterial({ color: colors.secondary, roughness: 0.5 });
    [-4.15, 4.15].forEach((wx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.44, 7.6), benchMat);
      bench.position.set(wx > 0 ? wx - 0.55 : wx + 0.55, 0.22, -0.4);
      this.sceneGroup.add(bench);

      for (let i = 0; i < 6; i++) {
        const lz = -3.4 + i * 1.2;
        const locker = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.15, 1.12), woodMat);
        locker.position.set(wx, 1.08, lz);
        const topStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.57, 0.16, 1.12),
          new THREE.MeshBasicMaterial({ color: colors.primary })
        );
        topStrip.position.set(wx, 2.22, lz);
        // Hanging spare jersey inside locker
        const spareJersey = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.58, 0.46),
          new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.75 })
        );
        spareJersey.position.set(wx > 0 ? wx - 0.26 : wx + 0.26, 1.45, lz);
        this.sceneGroup.add(locker, topStrip, spareJersey);
      }
    });

    // Tactical Whiteboard + Score Monitor on Front Wall
    const boardTex = makeCanvasTexture(512, 280, (ctx, w, h) => {
      ctx.fillStyle = '#0f3d26';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.beginPath();
      ctx.moveTo(w / 2, 20);
      ctx.lineTo(w / 2, h - 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
      ctx.stroke();
      // Tactical arrows & X/O markers
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 20px sans-serif';
      const pts = [
        [120, 140],
        [185, 85],
        [185, 195],
        [270, 110],
        [270, 170],
        [360, 140],
      ];
      pts.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(270, 110);
      ctx.lineTo(390, 75);
      ctx.moveTo(270, 170);
      ctx.lineTo(390, 205);
      ctx.stroke();
    });
    this.disposableTextures.push(boardTex);
    const whiteboard = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.25, 0.08),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.35 })
    );
    whiteboard.position.set(-0.9, 1.85, -4.45);
    this.sceneGroup.add(whiteboard);

    const tvTex = makeCanvasTexture(512, 240, (ctx, w, h) => {
      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = isFulltime ? (isWin ? '#10b981' : isLoss ? '#e11d48' : '#f59e0b') : '#0284c7';
      ctx.fillRect(0, 0, w, 48);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isFulltime ? 'VESTIÁRIO · FIM DE JOGO' : 'VESTIÁRIO · INTERVALO (1º TEMPO)',
        w / 2,
        32
      );
      ctx.font = 'bold 46px monospace';
      ctx.fillText(`${club.shortName} ${userGoals} x ${oppGoals} ${opp.shortName}`, w / 2, 128);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '18px sans-serif';
      ctx.fillText(
        isFulltime
          ? isWin
            ? 'VITÓRIA GARANTIDA! FESTA NO VESTIÁRIO'
            : isLoss
            ? 'HORA DE ANALISAR OS ERROS E REAGIR'
            : 'EMPATE FORA/EM CASA · FOCO NA SEQUÊNCIA'
          : 'PRELEÇÃO TÁTICA DO TÉCNICO PARA O 2º TEMPO',
        w / 2,
        186
      );
    });
    this.disposableTextures.push(tvTex);
    const tvScreen = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.96, 0.08),
      new THREE.MeshBasicMaterial({ map: tvTex })
    );
    tvScreen.position.set(1.55, 1.95, -4.45);
    this.sceneGroup.add(tvScreen);

    // Center Hydration Table + Cooler + Isotonic Bottles
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.56, 0.85),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
    );
    table.position.set(0.2, 0.28, -0.6);
    this.sceneGroup.add(table);
    for (let b = 0; b < 5; b++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.2, 10),
        new THREE.MeshStandardMaterial({
          color: b % 2 === 0 ? '#0ea5e9' : '#10b981',
          roughness: 0.25,
        })
      );
      bottle.position.set(-0.2 + b * 0.2, 0.66, -0.58 + (b % 2) * 0.14);
      this.sceneGroup.add(bottle);
    }

    // Head Coach Rig Giving Instructions in Front of Squad
    const coachProfile = this.buildClubCoach();
    const coachRig = buildCoachRig(coachProfile, colors, this.shadowTex, !this.isSoftwareGl);
    coachRig.root.position.set(-0.25, 0, -3.2);
    coachRig.root.rotation.y = 0.12;
    this.sceneGroup.add(coachRig.root);
    this.actors.push({
      rig: coachRig,
      mode: isFulltime ? (isLoss ? 'coach_angry' : isWin ? 'coach_calm' : 'coach_tactics') : 'coach_tactics',
      phaseOffset: 0,
      basePos: coachRig.root.position.clone(),
      baseYaw: 0.12,
    });

    // Teammates Around Locker Room Benches
    const teammates = this.pickTeammates(6);
    const lockerPositions: { pos: [number, number, number]; yaw: number }[] = [
      { pos: [-3.15, 0, -2.1], yaw: Math.PI / 2 },
      { pos: [-3.15, 0, -0.4], yaw: Math.PI / 2 },
      { pos: [-3.15, 0, 1.2], yaw: Math.PI / 2 },
      { pos: [3.15, 0, -2.1], yaw: -Math.PI / 2 },
      { pos: [3.15, 0, -0.4], yaw: -Math.PI / 2 },
      { pos: [3.15, 0, 1.2], yaw: -Math.PI / 2 },
    ];

    teammates.forEach((tm, idx) => {
      const slot = lockerPositions[idx];
      const rig = buildPlayerRig(tm, colors, this.shadowTex, 1, !this.isSoftwareGl, {
        club,
        kitChoice: 'home',
        outfitMode: 'match',
      });
      rig.root.position.set(slot.pos[0], slot.pos[1], slot.pos[2]);
      rig.root.rotation.y = slot.yaw;
      this.sceneGroup.add(rig.root);

      let actorMode: AnimatedActor['mode'] = idx % 2 === 0 ? 'locker_listen' : 'locker_drink';
      if (isFulltime) {
        if (isWin) actorMode = 'locker_celebrate';
        else if (isLoss) actorMode = 'locker_disappointed';
        else actorMode = idx % 2 === 0 ? 'locker_drink' : 'locker_listen';
      }

      this.actors.push({
        rig,
        mode: actorMode,
        phaseOffset: idx * 0.85,
        basePos: rig.root.position.clone(),
        baseYaw: slot.yaw,
      });
    });
  }

  private startLoop() {
    const glCtx = this.isSoftwareGl ? this.renderer.getContext() : null;
    const afterDraw = (next: () => void) => {
      if (!glCtx || !('fenceSync' in glCtx)) {
        this.softTimerId = window.setTimeout(next, 80);
        return;
      }
      const wgl2 = glCtx as WebGL2RenderingContext;
      const sync = wgl2.fenceSync(wgl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        this.softTimerId = window.setTimeout(next, 80);
        return;
      }
      const poll = () => {
        if (this.disposed) {
          wgl2.deleteSync(sync);
          return;
        }
        const status = wgl2.clientWaitSync(sync, 0, 0);
        if (status === wgl2.TIMEOUT_EXPIRED) {
          this.softTimerId = window.setTimeout(poll, 10);
          return;
        }
        wgl2.deleteSync(sync);
        this.softTimerId = window.setTimeout(next, 80);
      };
      this.softTimerId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      // Keyboard look-around support (WASD / Arrow keys)
      const lookSpeed = 1.65;
      if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) {
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + lookSpeed * dt, -2.05, 2.05);
      }
      if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) {
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - lookSpeed * dt, -2.05, 2.05);
      }
      if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) {
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + lookSpeed * 0.7 * dt, -0.68, 0.72);
      }
      if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) {
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - lookSpeed * 0.7 * dt, -0.68, 0.72);
      }

      this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.targetYaw, 10, dt);
      this.currentPitch = THREE.MathUtils.damp(this.currentPitch, this.targetPitch, 10, dt);

      const isBoardingStage =
        (this.config.mode === 'airplane' || this.config.mode === 'bus') &&
        this.config.travelStage === 'boarding';

      // Smooth boarding walk down jetway / coach steps, or smooth transition into cabin seat
      if (isBoardingStage) {
        const walkProgress = Math.min(1, this.elapsed / 3.4);
        if (this.config.mode === 'airplane') {
          this.baseEyePos.set(
            THREE.MathUtils.lerp(0.02, 0.0, walkProgress),
            1.56,
            THREE.MathUtils.lerp(5.25, 2.1, walkProgress)
          );
        } else {
          this.baseEyePos.set(
            THREE.MathUtils.lerp(0.75, -0.04, walkProgress),
            THREE.MathUtils.lerp(1.48, 1.54, walkProgress),
            THREE.MathUtils.lerp(4.35, 1.45, walkProgress)
          );
        }
      }

      this.currentEyePos.lerp(
        this.baseEyePos,
        this.isSoftwareGl ? 1 : Math.min(1, dt * 4.5)
      );

      // Authentic first-person camera breathing / road vibration / walk stride bob
      let bobX = 0;
      let bobY = Math.sin(this.elapsed * 2.1) * 0.006;
      let rollZ = 0;
      if (isBoardingStage) {
        const stillWalking = this.elapsed < 3.4;
        bobY = stillWalking ? Math.abs(Math.sin(this.elapsed * 5.8)) * 0.024 : Math.sin(this.elapsed * 2.2) * 0.005;
        bobX = stillWalking ? Math.sin(this.elapsed * 2.9) * 0.015 : 0;
      } else if (this.config.mode === 'airplane') {
        bobY = Math.sin(this.elapsed * 3.1) * 0.008;
        rollZ = Math.sin(this.elapsed * 1.4) * 0.008;
      } else if (this.config.mode === 'bus') {
        bobY = Math.sin(this.elapsed * 9.5) * 0.01 + Math.sin(this.elapsed * 3.2) * 0.006;
        bobX = Math.sin(this.elapsed * 4.7) * 0.008;
        rollZ = Math.sin(this.elapsed * 2.1) * 0.012;
      } else if (this.config.mode === 'tunnel') {
        bobY = Math.abs(Math.sin(this.elapsed * 5.2)) * 0.028;
        bobX = Math.sin(this.elapsed * 2.6) * 0.018;
      }

      this.camera.position.set(
        this.currentEyePos.x + bobX,
        this.currentEyePos.y + bobY,
        this.currentEyePos.z
      );
      this.camera.rotation.set(this.currentPitch, this.currentYaw, rollZ, 'YXZ');

      // Subtle counter-sway on foreground first-person hands
      this.fpHandsGroup.position.set(
        -bobX * 0.45,
        -bobY * 0.55,
        0
      );

      // Scroll exterior clouds / night streetlamps (slower while boarding at gate/CT)
      const speedMult = isBoardingStage ? 0.14 : 1.0;
      for (const prop of this.scrollingProps) {
        prop.mesh.position.z += prop.speed * speedMult * dt;
        if (prop.mesh.position.z > prop.resetZ) {
          prop.mesh.position.z = prop.minZ;
        }
      }

      // Animate all 3D teammates and coach/crew
      for (const actor of this.actors) {
        const t = this.elapsed + actor.phaseOffset;
        if (actor.walkForwardRange && actor.mode === 'tunnel_walk') {
          const cycle = (t * 0.65) % actor.walkForwardRange;
          actor.rig.root.position.z = actor.basePos.z - cycle;
        }
        animateArticulatedCharacter(actor.rig, {
          dt,
          elapsed: t,
          speed: actor.mode === 'tunnel_walk' ? 2.4 : 0,
          gaitPhase: t * 5.2,
          mode: actor.mode,
          sidelineStyle: 'motivador',
        });
      }

      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.softTimerId !== null) {
      clearTimeout(this.softTimerId);
      this.softTimerId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);

    this.clearSceneContents();
    this.disposableTextures.forEach((t) => t.dispose());
    this.envRenderTarget?.dispose();
    this.pmremGenerator?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

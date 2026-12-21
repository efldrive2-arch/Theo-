import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CLUBS } from '../data/brazilianFootball';
import { getClubKitColors } from '../data/clubCulture';
import {
  Club,
  CustomCoachProfile,
  PressBoardRoomType,
  SquadPlayer,
} from '../types/football';
import {
  animateArticulatedCharacter,
  buildCoachRig,
  buildPlayerRig,
  PlayerRig,
} from './playerMeshBuilder';
import { createContactShadowTexture } from './proceduralTextures';

export type PressBoardCameraPreset = 'desk' | 'audience' | 'wide';
export type PressBoardReactionMood = 'positive' | 'tense' | 'neutral';

export interface PressBoardSceneConfig {
  room: PressBoardRoomType;
  club: Club;
  opponentClub: Club;
  competitionName: string;
  timing: 'pre_match' | 'post_match';
  importanceLabel?: string;
  coachName?: string;
  playerName?: string;
}

interface SceneActor {
  rig: PlayerRig;
  role: 'speaker' | 'journalist' | 'director' | 'cameraman';
  baseMode:
    | 'coach_calm'
    | 'coach_tactics'
    | 'coach_angry'
    | 'locker_listen'
    | 'locker_disappointed'
    | 'bench_cheer'
    | 'idle';
  phaseOffset: number;
}

interface FlashEmitter {
  position: THREE.Vector3;
  bulbMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
}

interface PendingFlashPulse {
  triggerAt: number;
  emitterIndex: number;
  strength: number;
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

export class PressBoardScene3D {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sceneGroup = new THREE.Group();
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private shadowTex: THREE.Texture;

  private config: PressBoardSceneConfig;
  private cameraPreset: PressBoardCameraPreset = 'desk';
  private isSoftwareGl = false;
  private disposed = false;
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;

  private actors: SceneActor[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private flashEmitters: FlashEmitter[] = [];
  private pendingFlashes: PendingFlashPulse[] = [];
  private flashLightA: THREE.PointLight | null = null;
  private flashLightB: THREE.PointLight | null = null;
  private flashIntensityA = 0;
  private flashIntensityB = 0;
  private reactionMood: PressBoardReactionMood = 'neutral';
  private reactionUntil = 0;

  private yawOffset = 0;
  private pitchOffset = 0;
  private targetYawOffset = 0;
  private targetPitchOffset = 0;

  private baseCamPos = new THREE.Vector3(0.32, 1.54, 2.45);
  private baseCamTarget = new THREE.Vector3(0, 1.15, -1.6);
  private currentCamPos = new THREE.Vector3(0.32, 1.54, 2.45);
  private currentCamTarget = new THREE.Vector3(0, 1.15, -1.6);

  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, config: PressBoardSceneConfig) {
    this.container = container;
    this.config = config;
    this.shadowTex = createContactShadowTexture();
    this.disposableTextures.push(this.shadowTex);

    this.initRenderer();
    this.buildActiveRoom();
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
    this.renderer.toneMappingExposure = 1.14;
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

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.08, 60);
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

  public setRoom(room: PressBoardRoomType) {
    if (this.config.room === room) return;
    this.config = { ...this.config, room };
    this.buildActiveRoom();
  }

  public setCameraPreset(preset: PressBoardCameraPreset) {
    this.cameraPreset = preset;
    this.applyCameraPresetCoords();
    if (this.isSoftwareGl) {
      this.currentCamPos.copy(this.baseCamPos);
      this.currentCamTarget.copy(this.baseCamTarget);
    }
  }

  public updateLookDelta(dxPixels: number, dyPixels: number) {
    this.targetYawOffset = THREE.MathUtils.clamp(
      this.targetYawOffset - dxPixels * 0.0055,
      -0.85,
      0.85
    );
    this.targetPitchOffset = THREE.MathUtils.clamp(
      this.targetPitchOffset + dyPixels * 0.0035,
      -0.32,
      0.38
    );
  }

  public resetLook() {
    this.targetYawOffset = 0;
    this.targetPitchOffset = 0;
  }

  public triggerFlashBurst(count = 4) {
    if (this.config.room !== 'press' || this.flashEmitters.length === 0) return;
    const clamped = Math.max(1, Math.min(8, count));
    let offset = 0;
    for (let i = 0; i < clamped; i++) {
      this.pendingFlashes.push({
        triggerAt: this.elapsed + offset,
        emitterIndex: Math.floor(Math.random() * this.flashEmitters.length),
        strength: 0.85 + Math.random() * 0.45,
      });
      offset += 0.075 + Math.random() * 0.14;
    }
  }

  public triggerReaction(mood: PressBoardReactionMood) {
    this.reactionMood = mood;
    this.reactionUntil = this.elapsed + 2.8;
    if (this.config.room === 'press') {
      this.triggerFlashBurst(mood === 'positive' ? 5 : 3);
    }
  }

  private applyCameraPresetCoords() {
    if (this.config.room === 'press') {
      if (this.cameraPreset === 'audience') {
        this.baseCamPos.set(-0.92, 1.56, -0.95);
        this.baseCamTarget.set(0.05, 1.12, 2.3);
      } else if (this.cameraPreset === 'wide') {
        this.baseCamPos.set(2.55, 2.08, 3.2);
        this.baseCamTarget.set(0, 1.14, -0.6);
      } else {
        this.baseCamPos.set(0.32, 1.5, 2.25);
        this.baseCamTarget.set(0, 1.14, -1.65);
      }
    } else {
      if (this.cameraPreset === 'audience') {
        this.baseCamPos.set(0, 1.68, -1.95);
        this.baseCamTarget.set(0, 1.06, 1.3);
      } else if (this.cameraPreset === 'wide') {
        this.baseCamPos.set(-2.65, 2.02, 2.85);
        this.baseCamTarget.set(0.15, 1.05, -0.35);
      } else {
        this.baseCamPos.set(1.45, 1.58, 2.35);
        this.baseCamTarget.set(-0.1, 1.12, -1.1);
      }
    }
  }

  private clearSceneContents() {
    this.actors = [];
    this.flashEmitters = [];
    this.pendingFlashes = [];
    this.flashLightA = null;
    this.flashLightB = null;
    this.flashIntensityA = 0;
    this.flashIntensityB = 0;

    this.sceneGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.bumpMap?.dispose();
          std.roughnessMap?.dispose();
          m.dispose();
        });
      }
    });
    while (this.sceneGroup.children.length > 0) {
      this.sceneGroup.remove(this.sceneGroup.children[0]);
    }
  }

  private makeCoachProfile(overrides?: Partial<CustomCoachProfile>): CustomCoachProfile {
    const club = this.config.club;
    return {
      name: this.config.coachName ?? `Técnico ${club.shortName}`,
      nationalityState: club.state || 'SP',
      skinTone: '#b57b52',
      hairColor: '#1f2937',
      hairStyle: 'short',
      beardStyle: 'stubble',
      heightCm: 179,
      buildType: 'atletico',
      outfit: 'social_esportivo',
      suitColor: club.colors.primary || '#1e293b',
      accentColor: club.colors.accent || '#fbbf24',
      glasses: false,
      cap: false,
      sidelineStyle: 'motivador',
      preferredFormation: '4-3-3',
      ...overrides,
    };
  }

  private makeMediaOrDirectorRig(
    idx: number,
    suitColor: string,
    accentColor: string,
    glasses = false
  ): PlayerRig {
    const skinTones = ['#d9a07b', '#b57b52', '#8c5a3c', '#e6b89c', '#6e4228'];
    const hairColors = ['#18181b', '#3f2c22', '#475569', '#09090b', '#6b4f3a'];
    const hairStyles: CustomCoachProfile['hairStyle'][] = ['short', 'fade', 'short', 'long', 'fade'];
    const profile: CustomCoachProfile = {
      name: `Pessoa ${idx + 1}`,
      nationalityState: 'SP',
      skinTone: skinTones[idx % skinTones.length],
      hairColor: hairColors[idx % hairColors.length],
      hairStyle: hairStyles[idx % hairStyles.length],
      beardStyle: idx % 3 === 0 ? 'full' : idx % 2 === 0 ? 'stubble' : 'none',
      heightCm: 174 + (idx % 4) * 3,
      buildType: idx % 2 === 0 ? 'atletico' : 'esguio',
      outfit: 'terno_executivo',
      suitColor,
      accentColor,
      glasses,
      cap: false,
      sidelineStyle: 'estrategista',
      preferredFormation: '4-3-3',
    };
    return buildCoachRig(
      profile,
      getClubKitColors(this.config.club, 'home'),
      this.shadowTex,
      !this.isSoftwareGl
    );
  }

  private buildActiveRoom() {
    this.clearSceneContents();
    this.reactionMood = 'neutral';
    this.reactionUntil = 0;
    this.resetLook();
    this.applyCameraPresetCoords();
    this.currentCamPos.copy(this.baseCamPos);
    this.currentCamTarget.copy(this.baseCamTarget);

    if (this.config.room === 'press') {
      this.buildPressAuditorium();
      this.triggerFlashBurst(3);
    } else {
      this.buildExecutiveBoardroom();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildPressAuditorium() {
    const club = this.config.club;
    const opp = this.config.opponentClub;
    const colors = getClubKitColors(club, 'home');

    this.scene.background = new THREE.Color('#070d14');
    this.scene.fog = new THREE.Fog('#070d14', 9, 26);

    // Studio & Auditorium Lighting
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#0f172a', 0.92);
    const keyStage = new THREE.DirectionalLight('#fffbeb', 2.1);
    keyStage.position.set(1.8, 4.4, 3.2);
    if (!this.isSoftwareGl) {
      keyStage.castShadow = true;
      keyStage.shadow.mapSize.set(1024, 1024);
      keyStage.shadow.bias = -0.0005;
    }
    const rimClub = new THREE.DirectionalLight(colors.primary || '#38bdf8', 1.1);
    rimClub.position.set(-2.6, 2.8, -2.5);
    const deskSpot = new THREE.PointLight('#fff7ed', 2.4, 9);
    deskSpot.position.set(0, 2.65, -1.1);

    this.flashLightA = new THREE.PointLight('#ffffff', 0, 12, 1.5);
    this.flashLightA.position.set(-1.35, 1.55, 1.25);
    this.flashLightB = new THREE.PointLight('#e0f2fe', 0, 12, 1.5);
    this.flashLightB.position.set(1.35, 1.55, 1.35);

    this.sceneGroup.add(hemi, keyStage, rimClub, deskSpot, this.flashLightA, this.flashLightB);

    // Floor & Raised Podium Stage
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({ color: '#0d151d', roughness: 0.85, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !this.isSoftwareGl;

    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 3.4),
      new THREE.MeshStandardMaterial({ color: '#18232e', roughness: 0.52, metalness: 0.18 })
    );
    stage.position.set(0, 0.08, -1.85);
    stage.receiveShadow = !this.isSoftwareGl;

    const stageTrim = new THREE.Mesh(
      new THREE.BoxGeometry(7.24, 0.04, 0.06),
      new THREE.MeshBasicMaterial({ color: colors.accent || '#fbbf24' })
    );
    stageTrim.position.set(0, 0.16, -0.15);
    this.sceneGroup.add(floor, stage, stageTrim);

    // Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: '#0f1722', roughness: 0.72 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, 0.2), wallMat);
    backWall.position.set(0, 2.2, -3.55);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, 12), wallMat);
    leftWall.position.set(-5.6, 2.2, 0.5);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.4, 12), wallMat);
    rightWall.position.set(5.6, 2.2, 0.5);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 12), wallMat);
    ceiling.position.set(0, 4.3, 0.5);
    this.sceneGroup.add(backWall, leftWall, rightWall, ceiling);

    // Press Sponsor & Club Backdrop Board Behind Speaker
    const backdropTex = makeCanvasTexture(1024, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#071019');
      grad.addColorStop(0.5, colors.primary || '#0f2942');
      grad.addColorStop(1, '#071019');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Diagonal sponsor grid tile texture
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let gx = 40; gx < w - 40; gx += 200) {
        for (let gy = 48; gy < h - 48; gy += 110) {
          ctx.fillRect(gx, gy, 152, 68);
        }
      }

      // Top broadcast bar
      ctx.fillStyle = colors.secondary || '#ffffff';
      ctx.fillRect(0, 0, w, 14);
      ctx.fillRect(0, h - 14, w, 14);

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `ENTREVISTA COLETIVA OFICIAL · ${this.config.competitionName.toUpperCase()}`,
        w / 2,
        102
      );

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 68px sans-serif';
      ctx.fillText(club.name.toUpperCase(), w / 2, 232);

      // Sponsor badges strip
      ctx.fillStyle = 'rgba(7, 13, 20, 0.86)';
      ctx.fillRect(110, 290, w - 220, 112);
      ctx.strokeStyle = colors.accent || '#fbbf24';
      ctx.lineWidth = 4;
      ctx.strokeRect(110, 290, w - 220, 112);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(
        `${club.shortName.toUpperCase()}  vs  ${opp.shortName.toUpperCase()}`,
        w / 2,
        344
      );
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(
        `${(this.config.timing === 'post_match' ? 'PÓS-JOGO' : 'PRÉ-JOGO').toUpperCase()} · ${club.stadium.toUpperCase()}`,
        w / 2,
        382
      );
    });
    this.disposableTextures.push(backdropTex);

    const backdropFrame = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.75, 0.12),
      new THREE.MeshStandardMaterial({ color: '#0b1219', roughness: 0.4, metalness: 0.4 })
    );
    backdropFrame.position.set(0, 1.72, -3.35);
    const backdropFace = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 2.55),
      new THREE.MeshStandardMaterial({ map: backdropTex, roughness: 0.55 })
    );
    backdropFace.position.set(0, 1.72, -3.28);
    this.sceneGroup.add(backdropFrame, backdropFace);

    // Press Desk + Front Nameplate
    const deskTopMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.25 });
    const deskApronMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.45 });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.92), deskTopMat);
    deskTop.position.set(0, 0.92, -1.25);
    deskTop.castShadow = !this.isSoftwareGl;
    const deskApron = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.76, 0.08), deskApronMat);
    deskApron.position.set(0, 0.54, -0.82);

    const plaqueTex = makeCanvasTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#07111a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = colors.accent || '#fbbf24';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(club.shortName.toUpperCase(), w / 2, 54);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('SALA DE IMPRENSA', w / 2, 98);
    });
    this.disposableTextures.push(plaqueTex);
    const frontPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.36),
      new THREE.MeshBasicMaterial({ map: plaqueTex })
    );
    frontPlaque.position.set(0, 0.58, -0.775);
    this.sceneGroup.add(deskTop, deskApron, frontPlaque);

    // 5 Tabletop Broadcast Microphones with Windscreens + Live Red Ring
    const micStemMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.85, roughness: 0.25 });
    const foamColors = ['#ef4444', '#0ea5e9', '#fbbf24', '#10b981', '#f8fafc'];
    const liveLedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    [-0.78, -0.38, 0, 0.38, 0.78].forEach((mx, idx) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.02, 12), micStemMat);
      base.position.set(mx, 0.97, -1.04);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.24, 8), micStemMat);
      stem.position.set(mx, 1.09, -1.06);
      stem.rotation.x = -0.35;
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.065, 0.055),
        new THREE.MeshStandardMaterial({ color: foamColors[idx % foamColors.length], roughness: 0.9 })
      );
      cube.position.set(mx, 1.2, -1.11);
      const ledRing = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 10), liveLedMat);
      ledRing.position.set(mx, 0.985, -1.04);
      this.sceneGroup.add(base, stem, cube, ledRing);
    });

    // Water Bottles + Press Tablet on Desk
    for (let b = 0; b < 2; b++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2 })
      );
      bottle.position.set(b === 0 ? -0.58 : 0.62, 1.05, -1.24);
      this.sceneGroup.add(bottle);
    }

    // Speaker Seated Behind Desk (Coach or Featured Athlete)
    let speakerRig: PlayerRig;
    if (this.config.playerName) {
      const squadP: SquadPlayer = {
        ...(club.squad[0] ?? CLUBS[0].squad[0]),
        name: this.config.playerName,
        playerPhotoUrl: undefined,
        photoUrl: undefined,
      };
      speakerRig = buildPlayerRig(squadP, colors, this.shadowTex, 1, !this.isSoftwareGl, {
        club,
        kitChoice: 'home',
        outfitMode: 'tracksuit',
      });
    } else {
      speakerRig = buildCoachRig(this.makeCoachProfile(), colors, this.shadowTex, !this.isSoftwareGl);
    }
    speakerRig.root.position.set(0, 0.16, -1.68);
    speakerRig.root.rotation.y = 0; // faces +Z toward journalists
    this.sceneGroup.add(speakerRig.root);
    this.actors.push({
      rig: speakerRig,
      role: 'speaker',
      baseMode: 'coach_tactics',
      phaseOffset: 0,
    });

    // Executive chair behind speaker
    const chairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.88, 0.1),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
    );
    chairBack.position.set(0, 1.02, -1.98);
    this.sceneGroup.add(chairBack);

    // Journalists & Photographers Audience Facing the Stage
    const pressSeats: { x: number; y: number; z: number; isPhotographer: boolean }[] = [
      { x: -1.65, y: 0, z: 1.05, isPhotographer: true },
      { x: -0.78, y: 0, z: 1.15, isPhotographer: false },
      { x: 0.82, y: 0, z: 1.15, isPhotographer: false },
      { x: 1.65, y: 0, z: 1.05, isPhotographer: true },
      { x: -1.95, y: 0.18, z: 2.35, isPhotographer: false },
      { x: -0.95, y: 0.18, z: 2.4, isPhotographer: true },
      { x: 0.95, y: 0.18, z: 2.4, isPhotographer: true },
      { x: 1.95, y: 0.18, z: 2.35, isPhotographer: false },
    ];

    const chairMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
    const camBodyMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.35, metalness: 0.6 });
    const lensMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.85, roughness: 0.2 });

    pressSeats.forEach((seat, idx) => {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.44), chairMat);
      chair.position.set(seat.x, seat.y + 0.24, seat.z + 0.12);
      this.sceneGroup.add(chair);

      const jRig = this.makeMediaOrDirectorRig(
        idx + 2,
        idx % 2 === 0 ? '#1e293b' : '#334155',
        colors.accent || '#fbbf24',
        idx % 3 === 1
      );
      jRig.root.position.set(seat.x, seat.y, seat.z);
      jRig.root.rotation.y = Math.PI + Math.atan2(-seat.x * 0.2, 2.5);
      this.sceneGroup.add(jRig.root);
      this.actors.push({
        rig: jRig,
        role: 'journalist',
        baseMode: 'locker_listen',
        phaseOffset: idx * 0.95,
      });

      if (seat.isPhotographer) {
        const dslr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.1), camBodyMat);
        dslr.position.set(seat.x, seat.y + 1.05, seat.z - 0.32);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.14, 12), lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(seat.x, seat.y + 1.05, seat.z - 0.41);

        const bulbMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), bulbMat);
        bulb.position.set(seat.x, seat.y + 1.14, seat.z - 0.33);

        const haloMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.44, 0.44),
          new THREE.MeshBasicMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        );
        haloMesh.position.set(seat.x, seat.y + 1.14, seat.z - 0.36);

        this.sceneGroup.add(dslr, lens, bulb, haloMesh);
        this.flashEmitters.push({
          position: new THREE.Vector3(seat.x, seat.y + 1.15, seat.z - 0.35),
          bulbMat,
          haloMesh,
        });
      }
    });

    // Center Aisle Broadcast TV Camera on Tripod with Red Tally LED
    const tripodMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.75, roughness: 0.3 });
    for (let l = 0; l < 3; l++) {
      const ang = (l * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 1.32, 8), tripodMat);
      leg.position.set(Math.sin(ang) * 0.16, 0.62, 1.85 + Math.cos(ang) * 0.16);
      leg.rotation.z = Math.sin(ang) * 0.22;
      leg.rotation.x = -Math.cos(ang) * 0.22;
      this.sceneGroup.add(leg);
    }
    const tvCam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.42), camBodyMat);
    tvCam.position.set(0, 1.28, 1.85);
    const tvLens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 14), lensMat);
    tvLens.rotation.x = Math.PI / 2;
    tvLens.position.set(0, 1.28, 1.56);
    const tally = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.03), liveLedMat);
    tally.position.set(0, 1.41, 1.72);
    this.sceneGroup.add(tvCam, tvLens, tally);
  }

  private buildExecutiveBoardroom() {
    const club = this.config.club;
    const colors = getClubKitColors(club, 'home');

    this.scene.background = new THREE.Color('#091015');
    this.scene.fog = new THREE.Fog('#091015', 10, 32);

    const hemi = new THREE.HemisphereLight('#fde68a', '#0f172a', 0.85);
    const chandelierLight = new THREE.PointLight('#fff7ed', 3.0, 14);
    chandelierLight.position.set(0, 2.85, 0);
    const accentGlow = new THREE.PointLight(colors.primary || '#10b981', 1.4, 9);
    accentGlow.position.set(-2.5, 2.2, -2.5);
    const windowLight = new THREE.DirectionalLight('#bae6fd', 1.6);
    windowLight.position.set(6, 3.2, -1);
    if (!this.isSoftwareGl) {
      windowLight.castShadow = true;
      windowLight.shadow.mapSize.set(1024, 1024);
    }
    this.sceneGroup.add(hemi, chandelierLight, accentGlow, windowLight);

    // Executive Parquet Floor & Club Carpet
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshStandardMaterial({ color: '#1e1610', roughness: 0.62, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !this.isSoftwareGl;

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 5.6),
      new THREE.MeshStandardMaterial({ color: '#0b1915', roughness: 0.92 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.008, 0);
    this.sceneGroup.add(floor, rug);

    // Mahogany Wood Walls + Panoramic Stadium Glass Window on Right
    const woodWallMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.52 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 4.0, 0.22), woodWallMat);
    backWall.position.set(0, 2.0, -3.8);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.0, 10), woodWallMat);
    leftWall.position.set(-4.6, 2.0, 0);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 }));
    ceiling.position.set(0, 3.9, 0);
    this.sceneGroup.add(backWall, leftWall, ceiling);

    // Right Window Frame Looking Out Over Floodlit Pitch
    const glassFrameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.65 });
    const rightSill = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.95, 10), woodWallMat);
    rightSill.position.set(4.4, 0.47, 0);
    const rightHeader = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.75, 10), woodWallMat);
    rightHeader.position.set(4.4, 3.55, 0);
    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 2.25),
      new THREE.MeshPhysicalMaterial({
        color: '#93c5fd',
        transparent: true,
        opacity: 0.16,
        roughness: 0.08,
        metalness: 0.1,
      })
    );
    glassPane.rotation.y = -Math.PI / 2;
    glassPane.position.set(4.32, 2.05, 0);
    this.sceneGroup.add(rightSill, rightHeader, glassPane);
    for (let mz = -3; mz <= 3; mz += 2) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.1), glassFrameMat);
      mullion.position.set(4.34, 2.05, mz);
      this.sceneGroup.add(mullion);
    }

    // Floodlit Stadium Pitch Visible Outside the Boardroom Window
    const exteriorPitch = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 22),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.85 })
    );
    exteriorPitch.rotation.x = -Math.PI / 2;
    exteriorPitch.position.set(14.5, -1.6, 0);
    const exteriorStand = new THREE.Mesh(
      new THREE.BoxGeometry(4, 9, 24),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.8 })
    );
    exteriorStand.position.set(24, 2.5, 0);
    const floodLights = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 1.4),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    floodLights.rotation.y = -Math.PI / 2;
    floodLights.position.set(21.8, 7.2, 0);
    this.sceneGroup.add(exteriorPitch, exteriorStand, floodLights);

    // Executive Boardroom Wall Display ("CONSELHO DELIBERATIVO · PRESIDÊNCIA")
    const boardWallTex = makeCanvasTexture(768, 360, (ctx, w, h) => {
      ctx.fillStyle = '#091511';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = colors.accent || '#fbbf24';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = colors.primary || '#10b981';
      ctx.fillRect(14, 14, w - 28, 74);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`DIRETORIA EXECUTIVA · ${club.name.toUpperCase()}`, w / 2, 62);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(this.config.competitionName.toUpperCase(), w / 2, 162);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(
        `PAUTA DECISIVA: ${club.shortName.toUpperCase()} vs ${this.config.opponentClub.shortName.toUpperCase()}`,
        w / 2,
        228
      );
      ctx.fillStyle = '#fbbf24';
      ctx.font = '18px sans-serif';
      ctx.fillText('CONFIANÇA DA DIRETORIA · META DE RESULTADOS E MORAL', w / 2, 294);
    });
    this.disposableTextures.push(boardWallTex);
    const wallDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.6),
      new THREE.MeshBasicMaterial({ map: boardWallTex })
    );
    wallDisplay.position.set(0, 2.08, -3.66);
    this.sceneGroup.add(wallDisplay);

    // Suspended Linear Executive Lamp Above Conference Table
    const lampBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 3.2),
      new THREE.MeshBasicMaterial({ color: '#fef3c7' })
    );
    lampBar.position.set(0, 2.95, 0);
    this.sceneGroup.add(lampBar);

    // Executive Mahogany Conference Table
    const mahoganyMat = new THREE.MeshStandardMaterial({ color: '#3b2013', roughness: 0.26, metalness: 0.14 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35, metalness: 0.7 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 3.8), mahoganyMat);
    tableTop.position.set(0, 0.78, 0);
    tableTop.castShadow = !this.isSoftwareGl;
    const pedA = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.74, 0.42), legMat);
    pedA.position.set(0, 0.37, -1.15);
    const pedB = pedA.clone();
    pedB.position.set(0, 0.37, 1.15);
    this.sceneGroup.add(tableTop, pedA, pedB);

    // Folders & Executive Tablets on the Table
    const folderMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.5 });
    const screenMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    [-0.9, 0.1, 0.95].forEach((tz) => {
      [-0.56, 0.56].forEach((tx) => {
        const folder = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.32), folderMat);
        folder.position.set(tx, 0.84, tz);
        this.sceneGroup.add(folder);
      });
    });
    const centerMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.3), screenMat);
    centerMonitor.position.set(0, 0.84, -1.35);
    this.sceneGroup.add(centerMonitor);

    // Club President at Head of Table (facing +Z) + 4 Directors Along Sides
    const presidentRig = this.makeMediaOrDirectorRig(0, '#0f172a', '#fbbf24', true);
    presidentRig.root.position.set(0, 0, -2.15);
    presidentRig.root.rotation.y = 0;
    this.sceneGroup.add(presidentRig.root);
    this.actors.push({
      rig: presidentRig,
      role: 'director',
      baseMode: 'locker_listen',
      phaseOffset: 0.2,
    });

    const directorSlots: { x: number; z: number; yaw: number }[] = [
      { x: -1.12, z: -0.9, yaw: Math.PI / 2 },
      { x: -1.12, z: 0.25, yaw: Math.PI / 2 },
      { x: 1.12, z: -0.9, yaw: -Math.PI / 2 },
      { x: 1.12, z: 0.25, yaw: -Math.PI / 2 },
    ];
    directorSlots.forEach((slot, idx) => {
      const dRig = this.makeMediaOrDirectorRig(
        idx + 1,
        idx % 2 === 0 ? '#111827' : '#1e293b',
        colors.accent || '#10b981',
        idx === 1
      );
      dRig.root.position.set(slot.x, 0, slot.z);
      dRig.root.rotation.y = slot.yaw;
      this.sceneGroup.add(dRig.root);
      this.actors.push({
        rig: dRig,
        role: 'director',
        baseMode: 'locker_listen',
        phaseOffset: idx * 1.1,
      });
    });

    // Manager / Player Speaking from Near End of Boardroom Table
    const speakerRig = this.config.playerName
      ? buildPlayerRig(
          {
            ...(club.squad[0] ?? CLUBS[0].squad[0]),
            name: this.config.playerName,
            playerPhotoUrl: undefined,
            photoUrl: undefined,
          },
          colors,
          this.shadowTex,
          1,
          !this.isSoftwareGl,
          { club, kitChoice: 'home', outfitMode: 'tracksuit' }
        )
      : buildCoachRig(this.makeCoachProfile(), colors, this.shadowTex, !this.isSoftwareGl);
    speakerRig.root.position.set(0, 0, 2.18);
    speakerRig.root.rotation.y = Math.PI;
    this.sceneGroup.add(speakerRig.root);
    this.actors.push({
      rig: speakerRig,
      role: 'speaker',
      baseMode: 'coach_calm',
      phaseOffset: 0,
    });
  }

  private startLoop() {
    const glCtx = this.isSoftwareGl ? this.renderer.getContext() : null;
    const afterDraw = (next: () => void) => {
      if (!glCtx || !('fenceSync' in glCtx)) {
        this.frameId = window.setTimeout(next, 80);
        return;
      }
      const wgl2 = glCtx as WebGL2RenderingContext;
      const sync = wgl2.fenceSync(wgl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        this.frameId = window.setTimeout(next, 80);
        return;
      }
      const poll = () => {
        if (this.disposed) {
          wgl2.deleteSync(sync);
          return;
        }
        const status = wgl2.clientWaitSync(sync, 0, 0);
        if (status === wgl2.TIMEOUT_EXPIRED) {
          this.frameId = window.setTimeout(poll, 10);
          return;
        }
        wgl2.deleteSync(sync);
        this.frameId = window.setTimeout(next, 80);
      };
      this.frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      // Smooth camera transition & subtle drag look offset
      this.yawOffset = THREE.MathUtils.damp(this.yawOffset, this.targetYawOffset, 8, dt);
      this.pitchOffset = THREE.MathUtils.damp(this.pitchOffset, this.targetPitchOffset, 8, dt);
      this.currentCamPos.lerp(this.baseCamPos, this.isSoftwareGl ? 1 : Math.min(1, dt * 6));
      this.currentCamTarget.lerp(this.baseCamTarget, this.isSoftwareGl ? 1 : Math.min(1, dt * 6));

      const dir = this.currentCamTarget.clone().sub(this.currentCamPos);
      const dist = dir.length();
      const baseYaw = Math.atan2(-dir.x, -dir.z);
      const horiz = Math.hypot(dir.x, dir.z);
      const basePitch = Math.atan2(dir.y, Math.max(0.001, horiz));
      const finalYaw = baseYaw + this.yawOffset;
      const finalPitch = THREE.MathUtils.clamp(basePitch + this.pitchOffset, -0.75, 0.65);

      const subtleBreath = Math.sin(this.elapsed * 1.4) * 0.012;
      this.camera.position.set(
        this.currentCamPos.x,
        this.currentCamPos.y + subtleBreath,
        this.currentCamPos.z
      );
      const lookPoint = new THREE.Vector3(
        this.currentCamPos.x - Math.sin(finalYaw) * Math.cos(finalPitch) * dist,
        this.currentCamPos.y + Math.sin(finalPitch) * dist,
        this.currentCamPos.z - Math.cos(finalYaw) * Math.cos(finalPitch) * dist
      );
      this.camera.lookAt(lookPoint);

      // Process 3D camera flash pulses
      if (this.pendingFlashes.length > 0) {
        const remaining: PendingFlashPulse[] = [];
        for (const pulse of this.pendingFlashes) {
          if (this.elapsed >= pulse.triggerAt) {
            const emitter = this.flashEmitters[pulse.emitterIndex];
            if (emitter) {
              emitter.bulbMat.color.set('#ffffff');
              (emitter.haloMesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
              emitter.haloMesh.scale.setScalar(1.35 * pulse.strength);
            }
            if (pulse.emitterIndex % 2 === 0) {
              this.flashIntensityA = 14 * pulse.strength;
            } else {
              this.flashIntensityB = 14 * pulse.strength;
            }
          } else {
            remaining.push(pulse);
          }
        }
        this.pendingFlashes = remaining;
      }

      // Decay flash lights & halo meshes smoothly
      this.flashIntensityA = Math.max(0, this.flashIntensityA - dt * 95);
      this.flashIntensityB = Math.max(0, this.flashIntensityB - dt * 95);
      if (this.flashLightA) this.flashLightA.intensity = this.flashIntensityA;
      if (this.flashLightB) this.flashLightB.intensity = this.flashIntensityB;
      for (const em of this.flashEmitters) {
        const mat = em.haloMesh.material as THREE.MeshBasicMaterial;
        if (mat.opacity > 0.01) {
          mat.opacity = Math.max(0, mat.opacity - dt * 6.5);
          if (mat.opacity <= 0.02) {
            em.bulbMat.color.set('#1e293b');
          }
        }
      }

      // Animate speaker, journalists, and board directors
      const isReacting = this.elapsed < this.reactionUntil;
      for (const actor of this.actors) {
        let activeMode = actor.baseMode;
        if (isReacting) {
          if (actor.role === 'speaker') {
            activeMode =
              this.reactionMood === 'tense'
                ? 'coach_angry'
                : this.reactionMood === 'positive'
                  ? 'coach_tactics'
                  : 'coach_calm';
          } else if (actor.role === 'director') {
            activeMode =
              this.reactionMood === 'positive'
                ? 'bench_cheer'
                : this.reactionMood === 'tense'
                  ? 'locker_disappointed'
                  : 'locker_listen';
          }
        }
        animateArticulatedCharacter(actor.rig, {
          dt,
          elapsed: this.elapsed + actor.phaseOffset,
          speed: 0,
          gaitPhase: 0,
          mode: activeMode,
          sidelineStyle: this.reactionMood === 'tense' ? 'pressao_total' : 'motivador',
        });
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.clearSceneContents();
    this.disposableTextures.forEach((t) => t.dispose());
    this.envRenderTarget?.dispose();
    this.pmremGenerator?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

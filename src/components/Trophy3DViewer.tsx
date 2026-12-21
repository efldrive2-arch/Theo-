import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, Flame, Mic, Music, RotateCcw, RotateCw, Sparkles, Sun, Trophy, Volume2, VolumeX } from 'lucide-react';
import { Club, TrophyTier } from '../types/football';
import { CLUBS } from '../data/brazilianFootball';
import { getClubAnthem } from '../data/clubCulture';
import { buildTrophyMesh, TrophyStyle } from '../engine/trophyMeshBuilder';
import { createContactShadowTexture } from '../engine/proceduralTextures';
import { audioSynth } from '../engine/audioSynth';

export type CeremonyLightingMode = 'gala' | 'stadium' | 'gold' | 'club';

interface Trophy3DViewerProps {
  competitionName: string;
  shortCompetition: string;
  clubShortName: string;
  clubName?: string;
  club?: Club;
  mvpName?: string;
  coachName?: string;
  decisiveScore?: string;
  year: number;
  tier: TrophyTier;
  accentColor?: string;
  secondaryColor?: string;
  heightClass?: string;
  compact?: boolean;
  autoCelebrate?: boolean;
  ceremonyMode?: boolean;
  liftSignal?: number;
  withAudio?: boolean;
  initialLightingMode?: CeremonyLightingMode;
}

interface ConfettiPiece {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
  swirlPhase: number;
  gravityScale: number;
}

interface SparkGlint {
  angle: number;
  radius: number;
  y: number;
  speedY: number;
  spinSpeed: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface PressFlash {
  pos: THREE.Vector3;
  timer: number;
  duration: number;
  maxScale: number;
}

interface FireworkSpark {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
}

const STYLE_LABELS: Record<TrophyStyle, string> = {
  world_cup: 'Réplica Globo Mundial Ouro 3D',
  libertadores: 'Réplica Taça Continental Clássica 3D',
  champions: 'Réplica Ânfora Europeia 3D',
  brasileirao: 'Réplica Taça Espiral Ouro 3D',
  copa_brasil: 'Réplica Taça Copa Prata 3D',
  estadual: 'Réplica Urna Federação Ouro 3D',
};

const LIGHTING_PRESETS: Array<{ id: CeremonyLightingMode; label: string }> = [
  { id: 'gala', label: 'Gala' },
  { id: 'stadium', label: 'Estádio' },
  { id: 'gold', label: 'Ouro' },
  { id: 'club', label: 'Clube' },
];

// Module-scoped reusable scratch objects (zero GC per frame)
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _colorGold = new THREE.Color('#fde047');
const _colorWarm = new THREE.Color('#fff5db');
const _colorSky = new THREE.Color('#7dd3fc');
const _colorWhite = new THREE.Color('#f8fafc');
const _bgTarget = new THREE.Color();
const _beamColorTarget = new THREE.Color();

function detectSoftwareGl(): boolean {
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

export const Trophy3DViewer: React.FC<Trophy3DViewerProps> = ({
  competitionName,
  shortCompetition,
  clubShortName,
  clubName,
  club,
  mvpName,
  coachName,
  decisiveScore,
  year,
  tier,
  accentColor,
  secondaryColor,
  heightClass = 'h-[340px] sm:h-[380px]',
  compact = false,
  autoCelebrate = false,
  ceremonyMode = false,
  liftSignal = 0,
  withAudio = true,
  initialLightingMode,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isLifting, setIsLifting] = useState(false);
  const [continuousConfetti, setContinuousConfetti] = useState(ceremonyMode);
  const [fireworksEnabled, setFireworksEnabled] = useState(ceremonyMode);
  const [lightingMode, setLightingMode] = useState<CeremonyLightingMode>(
    initialLightingMode ?? (ceremonyMode ? 'gala' : 'gold')
  );
  const [styleLabel, setStyleLabel] = useState<string>('Réplica 3D');
  const [narrationCaption, setNarrationCaption] = useState<string>('');
  const [activeAnthemTitle, setActiveAnthemTitle] = useState<string>('');
  const [audioMuted, setAudioMuted] = useState<boolean>(() => audioSynth.isMuted());

  const resolvedClubRef = useRef<Club | null>(null);
  resolvedClubRef.current =
    club ??
    CLUBS.find(
      (c) =>
        (clubName && c.name.toLowerCase() === clubName.toLowerCase()) ||
        c.shortName.toLowerCase() === clubShortName.toLowerCase()
    ) ??
    null;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const continuousConfettiRef = useRef(continuousConfetti);
  continuousConfettiRef.current = continuousConfetti;
  const fireworksEnabledRef = useRef(fireworksEnabled);
  fireworksEnabledRef.current = fireworksEnabled;
  const lightingModeRef = useRef<CeremonyLightingMode>(lightingMode);
  lightingModeRef.current = lightingMode;
  const withAudioRef = useRef(withAudio);
  withAudioRef.current = withAudio;
  const narrationMetaRef = useRef({
    clubName: clubName || clubShortName,
    mvpName,
    coachName,
    decisiveScore,
  });
  narrationMetaRef.current = {
    clubName: clubName || clubShortName,
    mvpName,
    coachName,
    decisiveScore,
  };

  const cameraPresetRef = useRef<((preset: 'hero' | 'front' | 'top') => void) | null>(null);
  const triggerLiftRef = useRef<((playSound?: boolean) => void) | null>(null);
  const triggerFireworkRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = ceremonyMode ? 1.28 : 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = ceremonyMode ? '#050811' : '#060c0e';
    scene.background = new THREE.Color(initialBg);
    const sceneFog = new THREE.FogExp2(ceremonyMode ? 0x050811 : 0x060c0e, 0.042);
    scene.fog = sceneFog;

    // Museum & Award Stage environment IBL for metallic gold/silver reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 45);
    camera.position.set(1.65, ceremonyMode ? 2.08 : 1.85, ceremonyMode ? 4.35 : 3.65);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, ceremonyMode ? 1.22 : 1.05, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.8;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const primaryHex = accentColor || '#f59e0b';
    const secondaryHex = secondaryColor || '#fde047';
    const clubPrimaryCol = new THREE.Color(primaryHex);
    const clubSecondaryCol = new THREE.Color(secondaryHex);

    // 3-Point Warm/Cool Studio Rig + Dynamic Ceremony Orbiting Lights
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e1b18, ceremonyMode ? 0.88 : 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5db, ceremonyMode ? 2.6 : 2.3);
    keyLight.position.set(3.2, 5.4, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -1.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.3);
    rimLight.position.set(-3.8, 3.6, -3.2);
    scene.add(rimLight);

    // Orbiting dual-color accent lamps reflecting across gold/silver engravings
    const orbitLightGold = new THREE.PointLight(0xfbbf24, 1.15, 11, 1.5);
    orbitLightGold.position.set(-2.2, 1.8, 2.3);
    scene.add(orbitLightGold);

    const orbitLightClub = new THREE.PointLight(clubPrimaryCol.getHex(), ceremonyMode ? 1.4 : 0.65, 11, 1.5);
    orbitLightClub.position.set(2.2, 2.1, -1.8);
    scene.add(orbitLightClub);

    const crownSpotLight = new THREE.PointLight(0xffe785, 0.0, 10.5, 1.4);
    crownSpotLight.position.set(0, 3.45, 0.85);
    scene.add(crownSpotLight);

    // Camera-flash strobe light for award ceremony press buzz
    const strobeFlashLight = new THREE.PointLight(0xffffff, 0.0, 14, 1.2);
    strobeFlashLight.position.set(0.8, 2.4, 3.8);
    scene.add(strobeFlashLight);

    // Grounded Museum Display Stage Plinth + Double Illuminated Rim + Contact Shadow
    const stageMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ceremonyMode ? '#0d1522' : '#0c1419'),
      metalness: 0.34,
      roughness: 0.44,
    });
    const stageDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.72, 0.1, 48), stageMat);
    stageDisc.position.y = -0.05;
    stageDisc.receiveShadow = !isSoftwareGl;
    scene.add(stageDisc);

    const outerStep = new THREE.Mesh(
      new THREE.CylinderGeometry(1.86, 2.02, 0.05, 48),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#070b11'),
        metalness: 0.25,
        roughness: 0.62,
      })
    );
    outerStep.position.y = -0.125;
    scene.add(outerStep);

    const stageRimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primaryHex),
      emissive: new THREE.Color(primaryHex),
      emissiveIntensity: ceremonyMode ? 0.55 : 0.28,
      metalness: 0.88,
      roughness: 0.22,
    });
    const stageRim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.018, 10, 64), stageRimMat);
    stageRim.rotation.x = Math.PI / 2;
    stageRim.position.y = 0.004;
    scene.add(stageRim);

    const outerRimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fde047'),
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: ceremonyMode ? 0.4 : 0.18,
      metalness: 0.9,
      roughness: 0.2,
    });
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.012, 8, 64), outerRimMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = -0.098;
    scene.add(outerRim);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    scene.add(contactShadow);

    // 4 Sweeping Volumetric Stadium / Gala Light Beams
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.98, 6.0, 20, 1, true);
    const beamSpecs = [
      { x: -1.65, y: 2.55, z: -1.85, baseZ: -0.36, baseX: 0.18, phase: 0.0, col: '#fde68a' },
      { x: 1.65, y: 2.55, z: -1.85, baseZ: 0.36, baseX: 0.18, phase: 1.4, col: primaryHex },
      { x: -0.95, y: 2.75, z: -2.35, baseZ: -0.19, baseX: 0.22, phase: 2.8, col: secondaryHex },
      { x: 0.95, y: 2.75, z: -2.35, baseZ: 0.19, baseX: 0.22, phase: 4.1, col: '#7dd3fc' },
    ];
    const beams = beamSpecs.map((spec) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.col),
        transparent: true,
        opacity: ceremonyMode ? 0.11 : 0.025,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.rotation.z = spec.baseZ;
      mesh.rotation.x = spec.baseX;
      scene.add(mesh);
      return { mesh, mat, spec };
    });

    // Subtle Back Halo Disc behind trophy for dramatic silhouette separation
    const backHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fde68a'),
      transparent: true,
      opacity: ceremonyMode ? 0.12 : 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const backHalo = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.45, 48), backHaloMat);
    backHalo.position.set(0, 1.45, -1.65);
    scene.add(backHalo);

    // Dual Golden Halo Shockwave Rings expanding from stage during Trophy Lift
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fde047'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(primaryHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockRingA = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 48), ringMatA);
    shockRingA.rotation.x = -Math.PI / 2;
    shockRingA.position.y = 0.03;
    const shockRingB = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.54, 48), ringMatB);
    shockRingB.rotation.x = -Math.PI / 2;
    shockRingB.position.y = 0.05;
    scene.add(shockRingA, shockRingB);

    // Stadium Photographer Camera Flash Glints in the background arc
    const FLASH_COUNT = 12;
    const flashGeo = new THREE.OctahedronGeometry(0.085, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, FLASH_COUNT);
    flashMesh.frustumCulled = false;
    const flashPool: PressFlash[] = [];
    for (let i = 0; i < FLASH_COUNT; i++) {
      const ang = -Math.PI * 0.85 + (i / (FLASH_COUNT - 1)) * Math.PI * 0.7;
      flashPool.push({
        pos: new THREE.Vector3(Math.cos(ang) * 3.1, 0.95 + (i % 3) * 0.65, Math.sin(ang) * 2.4 - 0.8),
        timer: 0,
        duration: 0.14 + (i % 3) * 0.04,
        maxScale: 0.9 + (i % 4) * 0.35,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      flashMesh.setMatrixAt(i, _dummy.matrix);
    }
    scene.add(flashMesh);

    // Build Procedural 3D Trophy Replica inside dedicated Lift Pivot Group
    const trophyLiftPivot = new THREE.Group();
    scene.add(trophyLiftPivot);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { group: trophyGroup, style } = buildTrophyMesh({
      competitionName,
      shortCompetition,
      clubShortName,
      year,
      tier,
      accentColor,
      maxAnisotropy: maxAniso,
    });
    trophyLiftPivot.add(trophyGroup);
    setStyleLabel(STYLE_LABELS[style]);

    // Upgraded 3D Metallic Confetti Cannon InstancedMesh (340 varied foil ribbons & streamers)
    const CONFETTI_COUNT = 340;
    const confGeo = new THREE.PlaneGeometry(0.105, 0.052);
    const confMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.72,
      side: THREE.DoubleSide,
    });
    const confettiMesh = new THREE.InstancedMesh(confGeo, confMat, CONFETTI_COUNT);
    confettiMesh.frustumCulled = false;

    const palette = [
      new THREE.Color(primaryHex),
      new THREE.Color(primaryHex),
      new THREE.Color(secondaryHex),
      new THREE.Color(secondaryHex),
      new THREE.Color(primaryHex),
      new THREE.Color('#fde047'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#fbbf24'),
    ];
    const confettiPool: ConfettiPiece[] = [];
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const isStreamer = i % 7 === 0;
      confettiPool.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotSpeed: new THREE.Vector3(),
        life: 0,
        maxLife: 4.0,
        scaleX: isStreamer ? 1.55 : 0.72 + (i % 5) * 0.14,
        scaleY: isStreamer ? 0.42 : 0.72 + ((i * 3) % 4) * 0.16,
        swirlPhase: i * 0.43,
        gravityScale: isStreamer ? 0.65 : 0.78 + (i % 4) * 0.1,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, _dummy.matrix);
      _tmpColor.copy(palette[i % palette.length]);
      confettiMesh.setColorAt(i, _tmpColor);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    scene.add(confettiMesh);

    // 3D Radial Fireworks InstancedMesh (framing trophy backdrop in champion club colors)
    const FW_COUNT = 260;
    const fwGeo = new THREE.OctahedronGeometry(0.055, 0);
    const fwMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireworkMesh = new THREE.InstancedMesh(fwGeo, fwMat, FW_COUNT);
    fireworkMesh.frustumCulled = false;
    const fireworkPool: FireworkSpark[] = [];
    for (let i = 0; i < FW_COUNT; i++) {
      fireworkPool.push({
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.2,
        size: 1,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      fireworkMesh.setMatrixAt(i, _dummy.matrix);
      fireworkMesh.setColorAt(i, clubPrimaryCol);
    }
    if (fireworkMesh.instanceColor) fireworkMesh.instanceColor.needsUpdate = true;
    scene.add(fireworkMesh);

    const fireworkFlashLight = new THREE.PointLight(clubPrimaryCol.getHex(), 0, 12, 1.3);
    fireworkFlashLight.position.set(0, 2.5, -2.2);
    scene.add(fireworkFlashLight);

    // 3D Ascending Golden Starlight Sparks (80 diamond glints orbiting raised trophy)
    const SPARK_COUNT = 80;
    const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
    sparkMesh.frustumCulled = false;
    const sparkPool: SparkGlint[] = [];
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparkPool.push({
        angle: (i / SPARK_COUNT) * Math.PI * 2,
        radius: 0.42 + (i % 7) * 0.15,
        y: 0.1,
        speedY: 0.55 + (i % 5) * 0.18,
        spinSpeed: 1.1 + (i % 4) * 0.35,
        life: 0,
        maxLife: 2.9,
        baseScale: 0.55 + (i % 5) * 0.22,
      });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummy.matrix);
      sparkMesh.setColorAt(i, i % 3 === 0 ? clubPrimaryCol : _colorGold);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    scene.add(sparkMesh);

    // Lift & Celebration Ceremony State Machine
    let liftElapsed = -1;
    const LIFT_DURATION = 4.8;
    let celebrationIntensity = 0;
    let ringATimer = -1;
    let ringBTimer = -1;
    let secondBurstFired = false;
    let thirdBurstFired = false;
    let anthemFired = false;
    let trickleCursor = 0;
    let trickleCooldown = 0;
    let flashCooldown = 0.25;
    let strobeEnergy = 0;
    let fireworkCursor = 0;
    let fireworkCooldown = 0.45;
    let fireworkDirtyFlush = false;

    const spawnFireworkBurst = (bx: number, by: number, bz: number, primaryFirst = true, count = 48) => {
      const colA = primaryFirst ? clubPrimaryCol : clubSecondaryCol;
      const colB = primaryFirst ? _colorGold : clubPrimaryCol;
      for (let i = 0; i < count; i++) {
        const idx = fireworkCursor % FW_COUNT;
        fireworkCursor++;
        const fp = fireworkPool[idx];
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i + Math.random() * 0.2;
        const speed = (1.55 + Math.random() * 1.1) * (i % 4 === 0 ? 0.65 : 1.0);
        fp.pos.set(bx, by, bz);
        fp.vel.set(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 0.25,
          Math.sin(phi) * Math.sin(theta) * speed * 0.65
        );
        fp.maxLife = 0.95 + Math.random() * 0.55;
        fp.life = fp.maxLife;
        fp.size = 0.8 + Math.random() * 0.85;
        _tmpColor.copy(i % 5 === 0 ? _colorWhite : i % 3 === 0 ? colB : colA);
        fireworkMesh.setColorAt(idx, _tmpColor);
      }
      if (fireworkMesh.instanceColor) fireworkMesh.instanceColor.needsUpdate = true;
      fireworkDirtyFlush = true;
      fireworkFlashLight.position.set(bx, by, bz);
      fireworkFlashLight.color.copy(colA);
      fireworkFlashLight.intensity = 4.6;
    };

    const spawnFireworkVolley = (dual = false) => {
      spawnFireworkBurst((Math.random() - 0.5) * 1.8 - (dual ? 0.85 : 0), 2.1 + Math.random() * 0.95, -2.0 - Math.random() * 1.0, true, dual ? 46 : 52);
      if (dual) {
        spawnFireworkBurst(0.85 + Math.random() * 0.95, 2.0 + Math.random() * 1.0, -2.1 - Math.random() * 0.9, false, 46);
      }
    };
    triggerFireworkRef.current = () => spawnFireworkVolley(true);

    const spawnSingleRainConfetti = (index: number) => {
      const c = confettiPool[index];
      c.pos.set(
        (Math.random() - 0.5) * 4.4,
        3.15 + Math.random() * 0.85,
        (Math.random() - 0.5) * 3.4
      );
      c.vel.set(
        (Math.random() - 0.5) * 0.55,
        -(0.35 + Math.random() * 0.65),
        (Math.random() - 0.5) * 0.55
      );
      c.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.rotSpeed.set(
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 6
      );
      c.maxLife = 4.5 + Math.random() * 1.4;
      c.life = c.maxLife;
    };

    const spawnConfettiWave = (waveStrength = 1.0) => {
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const c = confettiPool[i];
        const cannonSide = i % 2 === 0 ? -1 : 1;
        const isCenterSpray = i % 5 === 0;
        const isOverheadRain = i % 6 === 0;
        if (isOverheadRain) {
          c.pos.set(
            (Math.random() - 0.5) * 4.2,
            2.95 + Math.random() * 0.9,
            (Math.random() - 0.5) * 3.2
          );
          c.vel.set(
            (Math.random() - 0.5) * 1.2 * waveStrength,
            (0.4 + Math.random() * 1.2) * waveStrength,
            (Math.random() - 0.5) * 1.2 * waveStrength
          );
        } else if (isCenterSpray) {
          c.pos.set((Math.random() - 0.5) * 0.45, 2.05 + Math.random() * 0.3, (Math.random() - 0.5) * 0.45);
          c.vel.set(
            (Math.random() - 0.5) * 2.8 * waveStrength,
            (2.4 + Math.random() * 2.3) * waveStrength,
            (Math.random() - 0.5) * 2.8 * waveStrength
          );
        } else {
          c.pos.set(cannonSide * (1.28 + Math.random() * 0.25), 0.14, (Math.random() - 0.5) * 0.65);
          c.vel.set(
            -cannonSide * (0.85 + Math.random() * 1.65) * waveStrength,
            (3.9 + Math.random() * 2.35) * waveStrength,
            (Math.random() - 0.5) * 2.05 * waveStrength
          );
        }
        c.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        c.rotSpeed.set(
          (Math.random() - 0.5) * 13,
          (Math.random() - 0.5) * 13,
          (Math.random() - 0.5) * 11
        );
        c.maxLife = 3.6 + Math.random() * 1.5;
        c.life = c.maxLife;
      }
      confettiMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < SPARK_COUNT; i++) {
        const sp = sparkPool[i];
        sp.angle = Math.random() * Math.PI * 2;
        sp.radius = 0.35 + Math.random() * 1.05;
        sp.y = 0.12 + Math.random() * 0.95;
        sp.maxLife = 2.6 + Math.random() * 1.6;
        sp.life = sp.maxLife;
      }
      sparkMesh.instanceMatrix.needsUpdate = true;
    };

    const startLiftCeremony = (playSound = true) => {
      if (disposed) return;
      liftElapsed = 0;
      ringATimer = 0;
      ringBTimer = -0.22;
      secondBurstFired = false;
      thirdBurstFired = false;
      anthemFired = !playSound;
      strobeEnergy = 1.0;
      setIsLifting(true);
      if (playSound) {
        audioSynth.stopAnthem();
        setActiveAnthemTitle('');
      }
      spawnConfettiWave(1.0);
      spawnFireworkVolley(true);
      fireworkCooldown = 0.65;
      if (playSound && withAudioRef.current) {
        audioSynth.playTrophyLiftFanfare(tier);
        const meta = narrationMetaRef.current;
        const spokenLine = audioSynth.playTrophyLiftNarration({
          clubName: meta.clubName,
          competitionName,
          shortCompetition,
          year,
          tier,
          captainOrMvp: meta.mvpName,
          coachName: meta.coachName,
          decisiveScore: meta.decisiveScore,
        });
        setNarrationCaption(spokenLine);
      }
    };

    triggerLiftRef.current = startLiftCeremony;

    // Camera Presets Helper
    cameraPresetRef.current = (preset: 'hero' | 'front' | 'top') => {
      if (preset === 'hero') {
        camera.position.set(1.65, ceremonyMode ? 2.08 : 1.85, ceremonyMode ? 4.35 : 3.65);
        controls.target.set(0, ceremonyMode ? 1.22 : 1.05, 0);
      } else if (preset === 'front') {
        camera.position.set(0, 1.35, ceremonyMode ? 4.2 : 3.75);
        controls.target.set(0, 1.15, 0);
      } else {
        camera.position.set(0.32, 2.75, 2.25);
        controls.target.set(0, 1.65, 0);
      }
      controls.update();
    };

    if (autoCelebrate) {
      startLiftCeremony(false);
    }

    let rafId = 0;
    let timerId = 0;
    let lastTs = performance.now();

    const stepAndRender = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now * 0.001;
      const mode = lightingModeRef.current;

      // Update Trophy Lift Choreography
      let targetLiftY = 0;
      let targetPitchX = 0;
      let targetRollZ = 0;
      let spinBoost = 1;

      if (liftElapsed >= 0) {
        liftElapsed += dt;
        const p = Math.min(1, liftElapsed / LIFT_DURATION);

        if (!anthemFired && p >= 0.34 && withAudioRef.current && !audioSynth.isMuted()) {
          anthemFired = true;
          const championClub = resolvedClubRef.current;
          if (championClub) {
            const anthem = getClubAnthem(championClub);
            setActiveAnthemTitle(anthem.title);
            void audioSynth.playRealAnthem({
              audioKey: anthem.audioKey ?? anthem.id,
              query: anthem.title,
              melodyHz: anthem.melodyHz,
              bpm: anthem.bpm,
              fallbackNational: anthem.category === 'nacional',
              preferSynth: anthem.preferSynth,
            });
          }
        }
        if (!secondBurstFired && p >= 0.3) {
          secondBurstFired = true;
          ringATimer = 0;
          spawnConfettiWave(0.92);
          spawnFireworkVolley(true);
          strobeEnergy = Math.max(strobeEnergy, 0.85);
        }
        if (!thirdBurstFired && p >= 0.64) {
          thirdBurstFired = true;
          ringBTimer = 0;
          spawnFireworkBurst(0, 2.85, -2.2, true, 54);
          strobeEnergy = Math.max(strobeEnergy, 0.6);
        }

        let liftEnv = 0;
        if (p < 0.22) {
          const u = p / 0.22;
          liftEnv = 1 - Math.pow(1 - u, 3);
        } else if (p < 0.74) {
          const holdU = (p - 0.22) / 0.52;
          liftEnv = 1 + Math.sin(holdU * Math.PI) * 0.12;
        } else {
          const downU = (p - 0.74) / 0.26;
          liftEnv = 1 - downU * downU * (3 - 2 * downU);
        }

        targetLiftY = liftEnv * 0.6;
        targetPitchX = -0.14 * liftEnv + Math.sin(liftElapsed * 3.4) * 0.045 * liftEnv;
        targetRollZ = Math.sin(liftElapsed * 2.5) * 0.08 * liftEnv;
        spinBoost = 1 + liftEnv * 2.5;
        celebrationIntensity = THREE.MathUtils.damp(celebrationIntensity, liftEnv, 8, dt);

        if (p >= 1) {
          liftElapsed = -1;
          setIsLifting(false);
          setNarrationCaption('');
        }
      } else {
        celebrationIntensity = THREE.MathUtils.damp(celebrationIntensity, 0, 5, dt);
      }

      // Gentle continuous celebratory papel picado rain in champion club colors
      if (continuousConfettiRef.current || liftElapsed >= 0) {
        trickleCooldown -= dt;
        if (trickleCooldown <= 0) {
          trickleCooldown = liftElapsed >= 0 ? 0.04 : 0.055;
          const batch = liftElapsed >= 0 ? 4 : 3;
          for (let k = 0; k < batch; k++) {
            const idx = trickleCursor % CONFETTI_COUNT;
            trickleCursor++;
            if (confettiPool[idx].life <= 0.15) {
              spawnSingleRainConfetti(idx);
            }
          }
        }
      }

      // Continuous rhythmic 3D fireworks when ceremony fireworks are enabled or during trophy lift
      if (fireworksEnabledRef.current || liftElapsed >= 0) {
        fireworkCooldown -= dt;
        if (fireworkCooldown <= 0) {
          fireworkCooldown = liftElapsed >= 0 ? 0.68 + Math.random() * 0.45 : 1.15 + Math.random() * 0.85;
          spawnFireworkBurst(
            (Math.random() - 0.5) * 3.1,
            1.95 + Math.random() * 1.15,
            -1.85 - Math.random() * 1.25,
            Math.random() > 0.45,
            46
          );
        }
      }

      trophyLiftPivot.position.y = THREE.MathUtils.damp(trophyLiftPivot.position.y, targetLiftY, 10, dt);
      trophyLiftPivot.rotation.x = THREE.MathUtils.damp(trophyLiftPivot.rotation.x, targetPitchX, 10, dt);
      trophyLiftPivot.rotation.z = THREE.MathUtils.damp(trophyLiftPivot.rotation.z, targetRollZ, 10, dt);

      if (autoRotateRef.current || liftElapsed >= 0) {
        trophyGroup.rotation.y += dt * 0.45 * spinBoost;
      }

      // Dynamic Lighting Themes (Gala / Estádio / Ouro / Clube)
      const bgHex =
        mode === 'stadium'
          ? '#071222'
          : mode === 'gold'
          ? '#0f0c06'
          : mode === 'club'
          ? '#090e14'
          : '#050811';
      _bgTarget.set(bgHex);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_bgTarget, Math.min(1, dt * 4));
      }
      sceneFog.color.copy(scene.background as THREE.Color);

      const pulseBeat = 0.5 + 0.5 * Math.sin(nowSec * (liftElapsed >= 0 ? 4.8 : 2.1));

      if (mode === 'stadium') {
        keyLight.color.lerp(_colorWhite, Math.min(1, dt * 4));
        rimLight.color.lerp(_colorSky, Math.min(1, dt * 4));
        orbitLightGold.color.lerp(_colorWhite, Math.min(1, dt * 4));
        orbitLightClub.color.lerp(_colorSky, Math.min(1, dt * 4));
        stageRimMat.emissive.lerp(_colorSky, Math.min(1, dt * 4));
      } else if (mode === 'gold') {
        keyLight.color.lerp(_colorWarm, Math.min(1, dt * 4));
        rimLight.color.lerp(_colorGold, Math.min(1, dt * 4));
        orbitLightGold.color.lerp(_colorGold, Math.min(1, dt * 4));
        orbitLightClub.color.lerp(_colorWarm, Math.min(1, dt * 4));
        stageRimMat.emissive.lerp(_colorGold, Math.min(1, dt * 4));
      } else if (mode === 'club') {
        keyLight.color.lerp(_colorWarm, Math.min(1, dt * 4));
        rimLight.color.lerp(clubSecondaryCol, Math.min(1, dt * 4));
        orbitLightGold.color.lerp(clubPrimaryCol, Math.min(1, dt * 4));
        orbitLightClub.color.lerp(clubSecondaryCol, Math.min(1, dt * 4));
        stageRimMat.emissive.lerp(clubPrimaryCol, Math.min(1, dt * 4));
      } else {
        // gala: rich warm gold + club primary + cool rim contrast
        keyLight.color.lerp(_colorWarm, Math.min(1, dt * 4));
        rimLight.color.lerp(_colorSky, Math.min(1, dt * 4));
        orbitLightGold.color.lerp(_colorGold, Math.min(1, dt * 4));
        orbitLightClub.color.lerp(clubPrimaryCol, Math.min(1, dt * 4));
        stageRimMat.emissive.lerp(clubPrimaryCol, Math.min(1, dt * 4));
      }

      // Orbiting accent lamps produce live moving metallic highlights across the cup
      const orbitSpeed = 0.75 + celebrationIntensity * 1.45;
      orbitLightGold.position.set(
        Math.cos(nowSec * orbitSpeed) * 2.55,
        1.75 + Math.sin(nowSec * 1.3) * 0.4,
        Math.sin(nowSec * orbitSpeed) * 2.55
      );
      orbitLightClub.position.set(
        Math.cos(nowSec * orbitSpeed + Math.PI) * 2.6,
        2.0 + Math.cos(nowSec * 1.1) * 0.45,
        Math.sin(nowSec * orbitSpeed + Math.PI) * 2.6
      );

      crownSpotLight.intensity =
        (ceremonyMode ? 1.6 : 0.35) + celebrationIntensity * 5.6 + pulseBeat * (ceremonyMode ? 0.9 : 0.2);
      orbitLightGold.intensity = 1.05 + celebrationIntensity * 1.9 + pulseBeat * 0.35;
      orbitLightClub.intensity = (ceremonyMode ? 1.45 : 0.75) + celebrationIntensity * 2.1;
      rimLight.intensity = 1.2 + celebrationIntensity * 1.25;
      stageRimMat.emissiveIntensity = (ceremonyMode ? 0.55 : 0.28) + pulseBeat * 0.45 + celebrationIntensity * 0.95;
      outerRimMat.emissiveIntensity = (ceremonyMode ? 0.42 : 0.18) + (1 - pulseBeat) * 0.35 + celebrationIntensity * 0.85;

      // Contact Shadow responds to lift elevation
      contactShadow.scale.setScalar(1 + trophyLiftPivot.position.y * 0.45);
      (contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0.26,
        0.72 - trophyLiftPivot.position.y * 0.55
      );

      // Sweeping Volumetric Stadium Light Beams
      const beamBaseOpacity = ceremonyMode ? 0.11 : 0.03;
      const beamSweepSpeed = 1.2 + celebrationIntensity * 1.35;
      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        const wave = Math.sin(nowSec * beamSweepSpeed + b.spec.phase);
        b.mesh.rotation.z = b.spec.baseZ + wave * (0.16 + celebrationIntensity * 0.12);
        b.mesh.rotation.x = b.spec.baseX + Math.cos(nowSec * 0.85 + b.spec.phase) * 0.06;
        b.mat.opacity = beamBaseOpacity + celebrationIntensity * 0.18 + Math.max(0, wave) * 0.035;

        if (mode === 'stadium') {
          _beamColorTarget.copy(i % 2 === 0 ? _colorWhite : _colorSky);
        } else if (mode === 'gold') {
          _beamColorTarget.copy(i % 2 === 0 ? _colorGold : _colorWarm);
        } else if (mode === 'club') {
          _beamColorTarget.copy(i % 2 === 0 ? clubPrimaryCol : clubSecondaryCol);
        } else {
          _beamColorTarget.set(b.spec.col);
        }
        b.mat.color.lerp(_beamColorTarget, Math.min(1, dt * 4));
      }

      // Back Halo Aura behind trophy
      backHaloMat.opacity = (ceremonyMode ? 0.11 : 0.03) + celebrationIntensity * 0.18 + pulseBeat * 0.04;
      backHalo.scale.setScalar(1 + celebrationIntensity * 0.25 + pulseBeat * 0.05);
      backHaloMat.color.lerp(mode === 'stadium' ? _colorSky : mode === 'club' ? clubPrimaryCol : _colorGold, Math.min(1, dt * 4));

      // Camera-flash strobe bursts (active strongly during ceremonyMode or lifting)
      strobeEnergy = Math.max(0, strobeEnergy - dt * 1.7);
      const flashActive = liftElapsed >= 0 || ceremonyMode;
      if (flashActive) {
        flashCooldown -= dt;
        const interval = liftElapsed >= 0 ? 0.11 : 0.42;
        if (flashCooldown <= 0) {
          flashCooldown = interval + Math.random() * (liftElapsed >= 0 ? 0.14 : 0.55);
          const pick = flashPool[Math.floor(Math.random() * FLASH_COUNT)];
          pick.timer = pick.duration;
          if (liftElapsed >= 0) {
            strobeEnergy = Math.max(strobeEnergy, 0.55);
          }
        }
      }
      strobeFlashLight.intensity = strobeEnergy * (liftElapsed >= 0 ? 3.2 : 1.1);

      let anyFlashUpdated = false;
      for (let i = 0; i < FLASH_COUNT; i++) {
        const fp = flashPool[i];
        if (fp.timer > 0) {
          anyFlashUpdated = true;
          fp.timer -= dt;
          const u = Math.max(0, fp.timer / fp.duration);
          const sc = fp.maxScale * Math.sin(u * Math.PI);
          _dummy.position.copy(fp.pos);
          _dummy.rotation.set(nowSec * 3 + i, nowSec * 2, 0);
          _dummy.scale.set(sc, sc, sc);
          _dummy.updateMatrix();
          flashMesh.setMatrixAt(i, _dummy.matrix);
        } else if (fp.timer > -1) {
          fp.timer = -1;
          anyFlashUpdated = true;
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          flashMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      if (anyFlashUpdated) {
        flashMesh.instanceMatrix.needsUpdate = true;
      }

      // Update Shockwave Rings
      if (ringATimer >= 0) {
        ringATimer += dt;
        const rp = Math.min(1, ringATimer / 1.35);
        shockRingA.scale.setScalar(1 + rp * 3.2);
        ringMatA.opacity = (1 - rp) * 0.72;
        if (rp >= 1) ringATimer = -1;
      }
      if (ringBTimer > -0.3) {
        ringBTimer += dt;
        if (ringBTimer >= 0) {
          const rp = Math.min(1, ringBTimer / 1.45);
          shockRingB.scale.setScalar(1 + rp * 3.6);
          ringMatB.opacity = (1 - rp) * 0.62;
          if (rp >= 1) ringBTimer = -1;
        }
      }

      // Update 3D Confetti Particles (aerodynamic flutter + gravity + stage bounce)
      let anyConfettiUpdated = false;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const c = confettiPool[i];
        if (c.life > 0) {
          anyConfettiUpdated = true;
          c.life -= dt;

          c.vel.y -= 3.5 * c.gravityScale * dt;
          c.vel.x *= Math.pow(0.42, dt);
          c.vel.z *= Math.pow(0.42, dt);
          c.vel.x += Math.sin(nowSec * 4.5 + c.swirlPhase) * 0.72 * dt;
          c.vel.z += Math.cos(nowSec * 4.1 + c.swirlPhase) * 0.72 * dt;
          c.pos.addScaledVector(c.vel, dt);

          // Settle gently on stage disc floor
          if (c.pos.y <= 0.025 && c.vel.y < 0) {
            c.pos.y = 0.025;
            c.vel.y = 0;
            c.vel.x *= 0.84;
            c.vel.z *= 0.84;
            c.rot.x = Math.PI * 0.5;
          } else {
            c.rot.x += c.rotSpeed.x * dt;
            c.rot.y += c.rotSpeed.y * dt;
            c.rot.z += c.rotSpeed.z * dt;
          }

          const fade = Math.min(1, Math.max(0, c.life / 0.75));
          _dummy.position.copy(c.pos);
          _dummy.rotation.copy(c.rot);
          _dummy.scale.set(c.scaleX * fade, c.scaleY * fade, fade);
          _dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, _dummy.matrix);
        } else if (c.life > -1) {
          c.life = -1;
          anyConfettiUpdated = true;
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      if (anyConfettiUpdated) {
        confettiMesh.instanceMatrix.needsUpdate = true;
      }

      // Update Ascending Starlight Sparks
      let anySparkUpdated = false;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const sp = sparkPool[i];
        if (sp.life > 0) {
          anySparkUpdated = true;
          sp.life -= dt;
          sp.y += sp.speedY * dt;
          sp.angle += sp.spinSpeed * dt;
          const fade = Math.sin(Math.min(1, sp.life / sp.maxLife) * Math.PI);
          const twinkle = 0.7 + 0.3 * Math.sin(nowSec * 12 + i);
          const s = sp.baseScale * fade * twinkle;
          _dummy.position.set(
            Math.cos(sp.angle) * sp.radius,
            sp.y + trophyLiftPivot.position.y * 0.6,
            Math.sin(sp.angle) * sp.radius
          );
          _dummy.rotation.set(nowSec * 2.5 + i, sp.angle, 0);
          _dummy.scale.set(s, s, s);
          _dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, _dummy.matrix);
        } else if (sp.life > -1) {
          sp.life = -1;
          anySparkUpdated = true;
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      if (anySparkUpdated) {
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      // Update 3D Firework Sparks & Dynamic Sky Flash
      if (fireworkFlashLight.intensity > 0.02) {
        fireworkFlashLight.intensity = THREE.MathUtils.damp(fireworkFlashLight.intensity, 0, 5.5, dt);
      }
      let anyFireworkUpdated = false;
      for (let i = 0; i < FW_COUNT; i++) {
        const fp = fireworkPool[i];
        if (fp.life > 0) {
          anyFireworkUpdated = true;
          fp.life -= dt;
          fp.vel.y -= 1.45 * dt;
          const damp = Math.pow(0.28, dt);
          fp.vel.x *= damp;
          fp.vel.z *= damp;
          fp.pos.addScaledVector(fp.vel, dt);
          const u = Math.max(0, fp.life / fp.maxLife);
          const twinkle = 0.72 + 0.28 * Math.sin(nowSec * 22 + i * 1.4);
          const sc = fp.size * Math.pow(u, 0.65) * twinkle;
          _dummy.position.copy(fp.pos);
          _dummy.rotation.set(nowSec * 4 + i, nowSec * 3, 0);
          _dummy.scale.set(sc, sc, sc);
          _dummy.updateMatrix();
          fireworkMesh.setMatrixAt(i, _dummy.matrix);
        } else {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          fireworkMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
      if (anyFireworkUpdated || fireworkDirtyFlush) {
        fireworkMesh.instanceMatrix.needsUpdate = true;
        fireworkDirtyFlush = anyFireworkUpdated;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(stepAndRender, 80);
      } else {
        rafId = requestAnimationFrame(stepAndRender);
      }
    };

    stepAndRender();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      controls.dispose();
      envTarget.dispose();
      audioSynth.stopTrophyFanfare();
      audioSynth.stopNarration();
      audioSynth.stopAnthem();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.bumpMap?.dispose();
            m.dispose();
          });
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [competitionName, shortCompetition, clubShortName, year, tier, accentColor, secondaryColor, autoCelebrate, ceremonyMode]);

  // Allow external parents (Museum / Award Ceremony) to replay Trophy Lift + 3D Confetti
  useEffect(() => {
    if (liftSignal > 0) {
      triggerLiftRef.current?.(true);
    }
  }, [liftSignal]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-amber-400/35 bg-[#060c0e]">
      <div
        ref={mountRef}
        className={`w-full ${heightClass} cursor-grab active:cursor-grabbing`}
        aria-label={`Réplica 3D da taça ${shortCompetition}`}
      />

      {/* Top Subtle Exhibit Label (opaque backing, zero backdrop-blur) */}
      <div className="absolute top-3 left-3 pointer-events-none flex items-center gap-2 px-2.5 py-1 rounded bg-[#080e11]/92 border border-white/10 text-[10px] font-semibold text-amber-300">
        <Sparkles className="w-3 h-3 shrink-0" />
        <span>{styleLabel}</span>
      </div>

      {/* Live Official Ceremony Narration / Anthem Banner (opaque, zero backdrop-blur) */}
      {(isLifting && narrationCaption) || activeAnthemTitle ? (
        <div className="absolute bottom-14 left-3 right-3 pointer-events-none flex items-start gap-2 px-3 py-2 rounded-lg bg-[#060b0f]/95 border border-amber-400/40 shadow-lg">
          {activeAnthemTitle ? (
            <Music className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
          ) : (
            <Mic className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-wider text-amber-300">
              {activeAnthemTitle
                ? `Hino Oficial na Entrega da Taça · ${activeAnthemTitle}`
                : 'Narração Oficial · Fanfarra de Premiação'}
            </div>
            {narrationCaption && (
              <p className="text-[11px] font-medium text-white leading-snug">
                {narrationCaption}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {/* Bottom Interactive Inspection, Lighting & Confetti Dock */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#080e11] border-t border-white/10 text-[11px]">
        {!compact && (
          <div className="flex flex-wrap items-center gap-1">
            <Sun className="w-3 h-3 text-amber-300 mr-0.5 shrink-0" />
            {LIGHTING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setLightingMode(preset.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  lightingMode === preset.id
                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/45'
                    : 'bg-white/5 hover:bg-white/10 text-slate-400 border border-transparent'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => triggerLiftRef.current?.(true)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
              isLifting
                ? 'bg-amber-300 text-slate-950'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            <Trophy className="w-3 h-3 shrink-0" />
            {isLifting ? 'Erguendo Taça...' : 'Erguer Troféu'}
          </button>
          <button
            type="button"
            onClick={() => setContinuousConfetti((v) => !v)}
            title="Ativar ou pausar chuva de papel picado nas cores do clube"
            className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer whitespace-nowrap ${
              continuousConfetti
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                : 'bg-white/5 hover:bg-white/12 text-slate-300'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Papel Picado
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !fireworksEnabled;
              setFireworksEnabled(next);
              if (next) triggerFireworkRef.current?.();
            }}
            title="Ativar ou disparar fogos de artifício 3D nas cores do clube"
            className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer whitespace-nowrap ${
              fireworksEnabled
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                : 'bg-white/5 hover:bg-white/12 text-slate-300'
            }`}
          >
            <Flame className="w-3 h-3" />
            Fogos
          </button>
          {withAudio && (
            <button
              type="button"
              onClick={() => {
                const nextMuted = !audioSynth.isMuted();
                audioSynth.setMuted(nextMuted);
                if (nextMuted) {
                  audioSynth.stopAnthem();
                  setActiveAnthemTitle('');
                }
                setAudioMuted(nextMuted);
              }}
              title={audioMuted ? 'Ativar fanfarra e narração' : 'Silenciar fanfarra e narração'}
              className={`flex items-center gap-1 px-2 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                audioMuted
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                  : 'bg-white/5 hover:bg-white/12 text-slate-200'
              }`}
            >
              {audioMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-emerald-300" />}
              {audioMuted ? 'Mudo' : 'Som'}
            </button>
          )}
          <button
            type="button"
            onClick={() => cameraPresetRef.current?.('front')}
            className="flex items-center gap-1 px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-slate-200 font-semibold cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3 h-3 text-amber-300" />
            Placa
          </button>
          <button
            type="button"
            onClick={() => cameraPresetRef.current?.('top')}
            className="px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-slate-200 font-semibold cursor-pointer whitespace-nowrap"
          >
            Detalhe
          </button>
          <button
            type="button"
            onClick={() => cameraPresetRef.current?.('hero')}
            className="flex items-center gap-1 px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-slate-200 font-semibold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer whitespace-nowrap ${
              autoRotate
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                : 'bg-white/5 hover:bg-white/12 text-slate-300'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            {autoRotate ? 'Girando' : 'Girar'}
          </button>
        </div>
      </div>
    </div>
  );
};

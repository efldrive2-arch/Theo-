import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw, Shield, Shirt, Sparkles, User } from 'lucide-react';
import { getClubKitColors } from '../data/clubCulture';
import {
  animateArticulatedCharacter,
  buildPlayerRig,
  PlayerRig,
} from '../engine/playerMeshBuilder';
import { createContactShadowTexture } from '../engine/proceduralTextures';
import { Club, KitChoice, SquadPlayer } from '../types/football';

interface Kit3DViewerProps {
  club: Club;
  kitChoice: KitChoice;
  goalkeeperMode?: boolean;
  backName?: string;
  backNumber?: number;
  viewSide?: 'front' | 'back';
  heightClassName?: string;
}

type CameraPresetId = 'front' | 'crest' | 'back' | 'full';
type ViewerPoseId = 'idle' | 'celebrate' | 'run';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  front: { pos: [0, 1.32, 2.35], target: [0, 1.12, 0], label: 'Frente' },
  crest: { pos: [0.22, 1.34, 1.28], target: [0.06, 1.24, 0], label: 'Escudo' },
  back: { pos: [0, 1.36, -2.25], target: [0, 1.18, 0], label: 'Costas' },
  full: { pos: [0.75, 1.22, 3.2], target: [0, 0.92, 0], label: 'Corpo' },
};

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

function disposeObjectTree(group: THREE.Object3D) {
  group.traverse((obj) => {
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
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export const Kit3DViewer: React.FC<Kit3DViewerProps> = ({
  club,
  kitChoice,
  goalkeeperMode = false,
  backName = 'CRAQUE',
  backNumber = 10,
  viewSide = 'front',
  heightClassName = 'h-[360px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigHolderRef = useRef<THREE.Group | null>(null);
  const activeRigRef = useRef<PlayerRig | null>(null);
  const plinthAccentMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const maxAnisoRef = useRef(1);
  const isSoftRef = useRef(false);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>(
    viewSide === 'back' ? 'back' : 'front'
  );
  const [poseMode, setPoseMode] = useState<ViewerPoseId>('idle');
  const [autoRotate, setAutoRotate] = useState(false);

  const poseRef = useRef<ViewerPoseId>(poseMode);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    poseRef.current = poseMode;
  }, [poseMode]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = !isSoftRef.current && autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    setCameraPreset(viewSide === 'back' ? 'back' : 'front');
  }, [viewSide]);

  useEffect(() => {
    const spec = CAMERA_PRESETS[cameraPreset];
    desiredCamPosRef.current = new THREE.Vector3(...spec.pos);
    desiredTargetRef.current = new THREE.Vector3(...spec.target);
    if (isSoftRef.current && cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(desiredCamPosRef.current);
      controlsRef.current.target.copy(desiredTargetRef.current);
      controlsRef.current.update();
      desiredCamPosRef.current = null;
      desiredTargetRef.current = null;
    }
  }, [cameraPreset]);

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    isSoftRef.current = isSoftwareGl;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    maxAnisoRef.current = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071015');
    scene.fog = new THREE.Fog('#071015', 7, 18);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    const initialSpec = CAMERA_PRESETS[viewSide === 'back' ? 'back' : 'front'];
    camera.position.set(...initialSpec.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialSpec.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.95;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 1.6;
    controls.addEventListener('start', () => {
      desiredCamPosRef.current = null;
      desiredTargetRef.current = null;
      setAutoRotate(false);
    });
    controls.update();
    controlsRef.current = controls;

    // 3-Point Studio + Stadium Showcase Lighting
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#062016', 0.9);
    const keyLight = new THREE.DirectionalLight('#fffbeb', 2.4);
    keyLight.position.set(2.8, 4.6, 3.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
    }
    const fillLight = new THREE.DirectionalLight('#7dd3fc', 0.95);
    fillLight.position.set(-3.2, 2.2, 2.0);
    const rimLight = new THREE.DirectionalLight('#fbbf24', 1.25);
    rimLight.position.set(-1.4, 3.0, -3.5);
    scene.add(hemi, keyLight, fillLight, rimLight);

    // Composite Showcase Plinth (3 parts grounded cleanly at y = 0)
    const plinthGroup = new THREE.Group();
    const studioFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.0, 0.06, 48),
      new THREE.MeshStandardMaterial({ color: '#09141a', roughness: 0.85, metalness: 0.08 })
    );
    studioFloor.position.y = -0.15;
    studioFloor.receiveShadow = !isSoftwareGl;

    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 1.06, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: '#0f1b24', roughness: 0.42, metalness: 0.45 })
    );
    plinthBase.position.y = -0.06;
    plinthBase.receiveShadow = !isSoftwareGl;

    const plinthTopTurf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.88, 0.014, 48),
      new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.88, metalness: 0.02 })
    );
    plinthTopTurf.position.y = -0.005;
    plinthTopTurf.receiveShadow = !isSoftwareGl;

    const plinthAccentMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      roughness: 0.25,
      metalness: 0.65,
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 0.35,
    });
    plinthAccentMatRef.current = plinthAccentMat;
    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.91, 0.016, 10, 48),
      plinthAccentMat
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.002;
    plinthGroup.add(studioFloor, plinthBase, plinthTopTurf, plinthRing);
    scene.add(plinthGroup);

    const rigHolder = new THREE.Group();
    scene.add(rigHolder);
    rigHolderRef.current = rigHolder;

    const resizeObserver = new ResizeObserver(() => {
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const glCtx = isSoftwareGl ? renderer.getContext() : null;
    const afterDraw = (next: () => void) => {
      if (!glCtx || !('fenceSync' in glCtx)) {
        frameId = window.setTimeout(next, 80);
        return;
      }
      const wgl2 = glCtx as WebGL2RenderingContext;
      const sync = wgl2.fenceSync(wgl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(next, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          wgl2.deleteSync(sync);
          return;
        }
        const status = wgl2.clientWaitSync(sync, 0, 0);
        if (status === wgl2.TIMEOUT_EXPIRED) {
          frameId = window.setTimeout(poll, 10);
          return;
        }
        wgl2.deleteSync(sync);
        frameId = window.setTimeout(next, 80);
      };
      frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (desiredCamPosRef.current && desiredTargetRef.current && !isSoftwareGl) {
        camera.position.lerp(desiredCamPosRef.current, Math.min(1, dt * 8));
        controls.target.lerp(desiredTargetRef.current, Math.min(1, dt * 8));
        if (camera.position.distanceTo(desiredCamPosRef.current) < 0.015) {
          desiredCamPosRef.current = null;
          desiredTargetRef.current = null;
        }
      }

      controls.update();

      const rig = activeRigRef.current;
      if (rig) {
        const pose = poseRef.current;
        animateArticulatedCharacter(rig, {
          dt,
          elapsed,
          speed: pose === 'run' ? 6.5 : 0,
          gaitPhase: elapsed * 8.2,
          mode: pose,
          celebrationStyle: 'passinho_jamal',
          runningStyle: 'explosivo',
        });
        if (rig.clothUniforms) {
          rig.clothUniforms.uClothTime.value = elapsed;
          rig.clothUniforms.uClothSpeed.value = pose === 'run' ? 0.72 : 0.08;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeObjectTree(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rigHolderRef.current = null;
      activeRigRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  // Rebuild player rig seamlessly whenever kit, crest, placement, sponsor, or back print changes
  useEffect(() => {
    const holder = rigHolderRef.current;
    if (!holder) return;

    disposeObjectTree(holder);

    const colors = getClubKitColors(club, kitChoice);
    if (plinthAccentMatRef.current) {
      const accentColor = new THREE.Color(goalkeeperMode ? colors.gkColor : colors.primary);
      plinthAccentMatRef.current.color.copy(accentColor);
      plinthAccentMatRef.current.emissive.copy(accentColor);
    }

    const baseSquadMember = club.squad[0];
    const showcasePlayer: SquadPlayer = {
      id: 'kit-3d-showcase-player',
      number: Math.max(1, Math.min(99, Number(backNumber) || 10)),
      name: (backName || 'CRAQUE').trim() || 'CRAQUE',
      position: goalkeeperMode ? 'GOL' : 'ATA',
      rating: 86,
      pace: 86,
      shooting: 86,
      passing: 82,
      skinTone: baseSquadMember?.skinTone ?? '#c68b59',
      hairColor: baseSquadMember?.hairColor ?? '#141210',
      hairStyle: baseSquadMember?.hairStyle ?? 'fade',
      beardStyle: baseSquadMember?.beardStyle ?? 'stubble',
      bootColor: colors.accent || '#fbbf24',
      heightCm: 181,
      bodyType: 'atletico',
    };

    const shadowTex = createContactShadowTexture();
    const rig = buildPlayerRig(
      showcasePlayer,
      colors,
      shadowTex,
      maxAnisoRef.current,
      !isSoftRef.current,
      {
        club,
        kitChoice,
        outfitMode: 'match',
      }
    );
    activeRigRef.current = rig;
    holder.add(rig.root);

    return () => {
      shadowTex.dispose();
    };
  }, [club, kitChoice, goalkeeperMode, backName, backNumber]);

  return (
    <div
      className={`relative w-full ${heightClassName} rounded-xl overflow-hidden border border-white/15 bg-[#071015] select-none`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Left Minimal Badge */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#091218]/95 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
        <Shirt className="w-3 h-3" />
        Uniforme 3D Interativo · Arraste para Girar
      </div>

      {/* Bottom Compact HUD Dock (solid dark surface, zero backdrop-blur) */}
      <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#081016]/95 border border-white/15 rounded-lg px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => setCameraPreset(pid)}
              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                cameraPreset === pid
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              {CAMERA_PRESETS[pid].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['idle', User, 'Pose'],
              ['celebrate', Sparkles, 'Dança'],
              ['run', Shield, 'Correr'],
            ] as [ViewerPoseId, typeof User, string][]
          ).map(([pid, Icon, label]) => (
            <button
              key={pid}
              type="button"
              onClick={() => setPoseMode(pid)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                poseMode === pid
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border cursor-pointer whitespace-nowrap ${
              autoRotate
                ? 'bg-sky-400 text-slate-950 border-sky-300'
                : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            Girar
          </button>
        </div>
      </div>
    </div>
  );
};

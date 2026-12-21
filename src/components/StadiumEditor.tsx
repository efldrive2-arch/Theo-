import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, Building2, Check, CloudRain, Globe, Moon, Plus, Sun, Sunset, Trash2 } from 'lucide-react';
import { LIGHTING_PRESET_OPTIONS } from '../data/customCrestKitUtils';
import { createPitchTexture, createSkyDomeTexture } from '../engine/proceduralTextures';
import {
  createSuperellipseRingGeometry,
  createSuperellipseSteppedBowlGeometry,
  createSuperellipseWallGeometry,
  resolveDefaultRoundnessForShape,
  resolveStadiumExponent,
  sampleSuperellipsePoint,
} from '../engine/stadiumGeometryUtils';
import { WorldGlobe3D } from './WorldGlobe3D';
import {
  CustomStadiumConfig,
  LightingPreset,
  StadiumArchitecture,
  StadiumFloodlightStyle,
  StadiumRoofStyle,
  StadiumShape,
  StadiumTrackType,
  StadiumTurfPattern,
  StadiumTurfShade,
} from '../types/football';

interface StadiumEditorProps {
  stadiums: CustomStadiumConfig[];
  selectedStadiumId: string | null;
  onSaveStadium: (stadium: CustomStadiumConfig) => void;
  onDeleteStadium: (id: string) => void;
  onSelectStadium: (id: string | null) => void;
  onBack: () => void;
}

const DEFAULT_STADIUM: CustomStadiumConfig = {
  id: 'estadio-custom-1',
  name: 'Arena Brasil Sul',
  city: 'São Paulo',
  capacity: 58000,
  architecture: 'arena_moderna',
  stadiumShape: 'oval_redondo',
  bowlRoundness: 0.94,
  roofStyle: 'cobertura_total',
  standColor: '#1e252b',
  accentColor: '#10b981',
  trackType: 'gramado_proximo',
  turfPattern: 'listras_verticais',
  turfShade: 'esmeralda_vivo',
  netColor: '#f8fafc',
  floodlightStyle: 'torres_altas',
  crowdDensity: 0.92,
  defaultLighting: 'night',
};

const _rainDummy = new THREE.Object3D();

export const StadiumEditor: React.FC<StadiumEditorProps> = ({
  stadiums,
  selectedStadiumId,
  onSaveStadium,
  onDeleteStadium,
  onSelectStadium,
  onBack,
}) => {
  const [draft, setDraft] = useState<CustomStadiumConfig>(() => {
    const existing = stadiums.find((s) => s.id === selectedStadiumId);
    return existing ? { defaultLighting: 'night', ...existing } : { ...DEFAULT_STADIUM, id: `std-${Date.now()}` };
  });
  const [savedToast, setSavedToast] = useState(false);
  const [showWorldPicker, setShowWorldPicker] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const stadiumGroupRef = useRef<THREE.Group | null>(null);
  const maxAnisoRef = useRef(1);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const keyRef = useRef<THREE.DirectionalLight | null>(null);
  const rimRef = useRef<THREE.DirectionalLight | null>(null);
  const skyDomeMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const lampMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const pitchMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const rainDropsRef = useRef<{ x: number; y: number; z: number; speed: number }[]>([]);

  // Initialize 3D rotating stadium preview scene once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060c12);
    scene.fog = new THREE.FogExp2(0x060c12, 0.005);
    sceneRef.current = scene;
    rendererRef.current = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 280);
    camera.position.set(0, 46, 72);
    camera.lookAt(0, 2, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x112a1c, 0.85);
    const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
    key.position.set(35, 55, 30);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.95);
    rim.position.set(-34, 24, -30);
    scene.add(hemi, key, rim);
    hemiRef.current = hemi;
    keyRef.current = key;
    rimRef.current = rim;

    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(draft.defaultLighting ?? 'night'),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    skyDomeMatRef.current = skyMat;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 28, 18), skyMat);
    scene.add(skyDome);

    const rainCount = 320;
    const rainGeo = new THREE.BoxGeometry(0.05, 0.75, 0.05);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    rainMesh.visible = (draft.defaultLighting ?? 'night') === 'heavy_rain';
    const drops: { x: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < rainCount; i++) {
      const d = {
        x: (Math.random() - 0.5) * 64,
        y: Math.random() * 28,
        z: (Math.random() - 0.5) * 48,
        speed: 22 + Math.random() * 10,
      };
      drops.push(d);
      _rainDummy.position.set(d.x, d.y, d.z);
      _rainDummy.updateMatrix();
      rainMesh.setMatrixAt(i, _rainDummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
    scene.add(rainMesh);
    rainMeshRef.current = rainMesh;
    rainDropsRef.current = drops;

    const holder = new THREE.Group();
    scene.add(holder);
    stadiumGroupRef.current = holder;

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl?.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      holder.rotation.y += dt * 0.22;
      if (rainMesh.visible) {
        const list = rainDropsRef.current;
        for (let i = 0; i < list.length; i++) {
          const d = list[i];
          d.y -= d.speed * dt;
          d.x -= 2.4 * dt;
          if (d.y < 0) {
            d.y = 26 + Math.random() * 4;
            d.x = (Math.random() - 0.5) * 64;
            d.z = (Math.random() - 0.5) * 48;
          }
          _rainDummy.position.set(d.x, d.y, d.z);
          _rainDummy.rotation.set(0.06, 0, -0.09);
          _rainDummy.updateMatrix();
          rainMesh.setMatrixAt(i, _rainDummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (disposed) return;
      const nw = Math.max(1, el.clientWidth);
      const nh = Math.max(1, el.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      skyMat.map?.dispose();
      skyMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D Stadium preview model when draft changes
  useEffect(() => {
    const group = stadiumGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      group.remove(child);
    }

    const scale = 0.55;
    const pitchW = 48 * scale;
    const pitchH = 31 * scale;

    const apronCol =
      draft.trackType === 'pista_atletica' ? 0x8b3a2b : draft.trackType === 'tapete_escuro' ? 0x161c24 : 0x123222;
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(58 * scale, 41 * scale),
      new THREE.MeshStandardMaterial({ color: apronCol, roughness: 0.88 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.02;
    group.add(apron);

    const pitchTex = createPitchTexture(maxAnisoRef.current, draft);
    const isRain = (draft.defaultLighting ?? 'night') === 'heavy_rain';
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: isRain ? 0.34 : 0.85,
      envMapIntensity: isRain ? 1.4 : 0.65,
    });
    pitchMatRef.current = pitchMat;
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(pitchW, pitchH),
      pitchMat
    );
    pitch.rotation.x = -Math.PI / 2;
    group.add(pitch);

    const tiers = draft.capacity >= 60000 ? 4 : draft.capacity >= 32000 ? 3 : 2;
    const standOffset = draft.trackType === 'pista_atletica' ? 2.5 : draft.architecture === 'alcapao_raiz' ? -0.7 : 0;
    const bowlShape = draft.stadiumShape ?? 'oval_redondo';
    const bowlExp = resolveStadiumExponent(bowlShape, draft.bowlRoundness);

    const standMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(draft.standColor), roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(draft.accentColor), roughness: 0.45 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });

    const rxIn = pitchW / 2 + 4.4 + standOffset;
    const rzIn = pitchH / 2 + 3.8 + standOffset;
    const steps = tiers * 2;
    const stepW = 1.65;
    const stepH = 0.85;
    const rxOut = rxIn + steps * stepW + 0.9;
    const rzOut = rzIn + steps * stepW + 0.9;
    const roofH = 1.2 + steps * stepH + 1.8;

    if (draft.trackType === 'pista_atletica') {
      const trackRing = new THREE.Mesh(
        createSuperellipseRingGeometry(pitchW / 2 + 1.4, pitchH / 2 + 1.2, rxIn, rzIn, bowlExp, 64),
        new THREE.MeshStandardMaterial({ color: 0x8b3a2b, roughness: 0.9 })
      );
      trackRing.position.y = -0.01;
      group.add(trackRing);
    }

    // Seamless curved 360° stepped bowl
    const bowlMesh = new THREE.Mesh(
      createSuperellipseSteppedBowlGeometry({
        rxInner: rxIn,
        rzInner: rzIn,
        stepWidth: stepW,
        stepHeight: stepH,
        yStart: 0.2,
        steps,
        exp: bowlExp,
        segments: 68,
      }),
      standMat
    );
    group.add(bowlMesh);

    // Curved inner fascia ribbon + outer facade drum + crown stripe
    const ribbon = new THREE.Mesh(
      createSuperellipseWallGeometry(rxIn - 0.08, rzIn - 0.08, bowlExp, 0.55, 0.85, 68, 'in'),
      trimMat
    );
    const outerDrum = new THREE.Mesh(
      createSuperellipseWallGeometry(rxOut, rzOut, bowlExp, roofH, 0, 68, 'out'),
      standMat
    );
    const crownBand = new THREE.Mesh(
      createSuperellipseWallGeometry(rxOut + 0.08, rzOut + 0.08, bowlExp, 0.65, roofH - 0.7, 68, 'out'),
      trimMat
    );
    group.add(ribbon, outerDrum, crownBand);

    // Curved roof canopy
    if (draft.roofStyle === 'cobertura_total') {
      const roof = new THREE.Mesh(
        createSuperellipseRingGeometry(rxIn - 0.9, rzIn - 0.7, rxOut + 1.2, rzOut + 1.2, bowlExp, 68, false),
        roofMat
      );
      roof.position.y = roofH + 0.1;
      group.add(roof);
    } else if (draft.roofStyle === 'cobertura_lateral') {
      [-rzIn - (steps * stepW) * 0.5, rzIn + (steps * stepW) * 0.5].forEach((zs) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(pitchW * 1.05, 0.3, steps * stepW + 2.5), roofMat);
        wing.position.set(0, roofH, zs);
        wing.rotation.x = zs < 0 ? 0.06 : -0.06;
        group.add(wing);
      });
    }

    // Floodlight representation
    const activePreset: LightingPreset = draft.defaultLighting ?? 'night';
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7e6,
      emissiveIntensity: activePreset === 'day' ? 0.2 : activePreset === 'heavy_rain' ? 4.2 : 3.0,
    });
    lampMatRef.current = lampMat;
    if (draft.floodlightStyle === 'anel_led') {
      const ledRing = new THREE.Mesh(
        createSuperellipseWallGeometry(rxIn - 0.7, rzIn - 0.5, bowlExp, 0.45, roofH - 0.45, 68, 'in'),
        lampMat
      );
      group.add(ledRing);
    } else {
      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      angles.forEach((ang) => {
        const p = sampleSuperellipsePoint(ang, rxOut + 1.6, rzOut + 1.6, bowlExp);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 16, 8), roofMat);
        pole.position.set(p.x, 8, p.z);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 0.4), lampMat);
        lamp.position.set(p.x, 16, p.z);
        lamp.lookAt(0, 0, 0);
        group.add(pole, lamp);
      });
    }

    // Goals with custom net color
    const netMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(draft.netColor),
      wireframe: true,
    });
    [-pitchW / 2, pitchW / 2].forEach((gx) => {
      const net = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 4.4, 3, 2, 4), netMat);
      net.position.set(gx + (gx > 0 ? 0.6 : -0.6), 0.7, 0);
      group.add(net);
    });
  }, [draft]);

  // Update dynamic lighting, fog, sky dome, and heavy rain live in the 3D stadium preview
  useEffect(() => {
    const preset: LightingPreset = draft.defaultLighting ?? 'night';
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const hemi = hemiRef.current;
    const key = keyRef.current;
    const rim = rimRef.current;
    const skyMat = skyDomeMatRef.current;
    if (!scene || !renderer || !hemi || !key || !rim) return;

    if (skyMat) {
      skyMat.map?.dispose();
      skyMat.map = createSkyDomeTexture(preset);
      skyMat.needsUpdate = true;
    }

    if (preset === 'night') {
      scene.background = new THREE.Color(0x030812);
      scene.fog = new THREE.FogExp2(0x030812, 0.0045);
      renderer.toneMappingExposure = 1.15;
      key.color.setHex(0xfff4e0);
      key.intensity = 2.4;
      key.position.set(35, 55, 30);
      hemi.color.setHex(0x93c5fd);
      hemi.groundColor.setHex(0x112a1c);
      hemi.intensity = 0.78;
      rim.color.setHex(0x93c5fd);
      rim.intensity = 1.05;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 3.8;
    } else if (preset === 'sunset') {
      scene.background = new THREE.Color(0x2d1b2e);
      scene.fog = new THREE.FogExp2(0x2d1b2e, 0.0052);
      renderer.toneMappingExposure = 1.14;
      key.color.setHex(0xffb870);
      key.intensity = 2.45;
      key.position.set(-48, 24, 30);
      hemi.color.setHex(0xfda4af);
      hemi.groundColor.setHex(0x1f3622);
      hemi.intensity = 0.85;
      rim.color.setHex(0xfdba74);
      rim.intensity = 1.02;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 2.2;
    } else if (preset === 'orange_dusk') {
      scene.background = new THREE.Color(0x3a180d);
      scene.fog = new THREE.FogExp2(0x4a2010, 0.006);
      renderer.toneMappingExposure = 1.15;
      key.color.setHex(0xff8c3a);
      key.intensity = 2.65;
      key.position.set(-54, 17, 26);
      hemi.color.setHex(0xfb923c);
      hemi.groundColor.setHex(0x241f14);
      hemi.intensity = 0.88;
      rim.color.setHex(0xfed7aa);
      rim.intensity = 1.12;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 2.6;
    } else if (preset === 'dawn_mist') {
      scene.background = new THREE.Color(0x647d94);
      scene.fog = new THREE.FogExp2(0x9fb4c7, 0.011);
      renderer.toneMappingExposure = 1.08;
      key.color.setHex(0xffe8bd);
      key.intensity = 2.05;
      key.position.set(52, 18, -24);
      hemi.color.setHex(0xcbd5e1);
      hemi.groundColor.setHex(0x1f3d2b);
      hemi.intensity = 0.94;
      rim.color.setHex(0xe2e8f0);
      rim.intensity = 0.88;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 1.4;
    } else if (preset === 'heavy_rain') {
      scene.background = new THREE.Color(0x182232);
      scene.fog = new THREE.FogExp2(0x1c2838, 0.01);
      renderer.toneMappingExposure = 1.1;
      key.color.setHex(0xcbd5e1);
      key.intensity = 1.9;
      key.position.set(22, 46, 20);
      hemi.color.setHex(0x64748b);
      hemi.groundColor.setHex(0x112b1b);
      hemi.intensity = 0.78;
      rim.color.setHex(0x94a3b8);
      rim.intensity = 1.18;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 4.2;
    } else {
      scene.background = new THREE.Color(0x7cc4f5);
      scene.fog = new THREE.FogExp2(0x8fd0f7, 0.003);
      renderer.toneMappingExposure = 1.05;
      key.color.setHex(0xfffbe8);
      key.intensity = 2.5;
      key.position.set(32, 56, 22);
      hemi.color.setHex(0xbbe4ff);
      hemi.groundColor.setHex(0x23522d);
      hemi.intensity = 0.96;
      rim.color.setHex(0xe0f2fe);
      rim.intensity = 0.72;
      if (lampMatRef.current) lampMatRef.current.emissiveIntensity = 0.15;
    }

    if (rainMeshRef.current) {
      rainMeshRef.current.visible = preset === 'heavy_rain';
    }
    if (pitchMatRef.current) {
      pitchMatRef.current.roughness = preset === 'heavy_rain' ? 0.34 : 0.85;
      pitchMatRef.current.envMapIntensity = preset === 'heavy_rain' ? 1.4 : 0.65;
      pitchMatRef.current.needsUpdate = true;
    }
  }, [draft.defaultLighting]);

  const handleSaveAndUse = () => {
    const clean: CustomStadiumConfig = {
      ...draft,
      name: draft.name.trim() || 'Arena Personalizada',
      city: draft.city.trim() || 'Brasil',
    };
    onSaveStadium(clean);
    onSelectStadium(clean.id);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleNewStadium = () => {
    setDraft({
      ...DEFAULT_STADIUM,
      id: `std-${Date.now()}`,
      name: `Arena BR ${stadiums.length + 1}`,
    });
  };

  return (
    <div className="min-h-screen bg-[#060b09] text-slate-100 flex flex-col">
      {showWorldPicker && (
        <div className="fixed inset-0 z-50 bg-[#03070c]">
          <WorldGlobe3D
            mode="stadium_pick"
            title="Editor de Estádio · Escolher Clube / Cidade no Mapa-Múndi 3D"
            subtitle="Selecione qualquer clube no planeta para carregar estádio, cidade, capacidade e cor destaque"
            onBack={() => setShowWorldPicker(false)}
            onSelectClub={(club) => {
              setDraft((prev) => ({
                ...prev,
                name: club.stadium,
                city: club.isWorldClub
                  ? `${club.city}, ${club.countryName ?? club.countryCode ?? club.state}`
                  : `${club.city}, ${club.state}`,
                capacity: Math.min(85000, Math.max(12000, Math.round(club.capacity / 2000) * 2000)),
                accentColor: club.colors.primary,
              }));
              setShowWorldPicker(false);
            }}
          />
        </div>
      )}
      <header className="flex items-center justify-between gap-6 px-6 py-4 border-b border-white/10 bg-[#08100d]">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Menu
        </button>

        <h1 className="font-display font-extrabold text-2xl tracking-wide text-white">
          Editor de Estádios 3D
        </h1>

        <div className="flex items-center gap-2">
          <button
            onClick={handleNewStadium}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Novo Estádio
          </button>
          <button
            onClick={handleSaveAndUse}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            {savedToast ? 'Estádio Ativo!' : 'Salvar e Ativar Estádio'}
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        {/* Left: 3D Live Stadium Preview & Saved Stadiums List */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="relative h-[400px] rounded-xl overflow-hidden border border-white/10 bg-[#060c12]">
            <div ref={mountRef} className="w-full h-full" />
            <div className="pointer-events-none absolute top-4 left-4 bg-[#081116]/90 border border-white/15 rounded-lg px-3.5 py-2">
              <div className="font-display font-bold text-xl text-white">{draft.name}</div>
              <div className="text-xs text-slate-300 font-mono-tabular">
                {draft.city} · Capacidade: {draft.capacity.toLocaleString('pt-BR')} torcedores
              </div>
            </div>
            <div className="pointer-events-none absolute bottom-3 right-4 text-xs font-semibold text-emerald-400 bg-[#081116]/90 px-3 py-1 rounded border border-white/10">
              Disponível em Partidas Offline e Online
            </div>
          </div>

          {/* Saved Custom Stadiums */}
          <div className="rounded-xl border border-white/10 bg-[#0b1410] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-400" />
                Meus Estádios Salvos ({stadiums.length})
              </h2>
              {selectedStadiumId && (
                <button
                  onClick={() => onSelectStadium(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Usar Estádio Padrão do Clube
                </button>
              )}
            </div>

            {stadiums.length === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhum estádio salvo ainda. Personalize ao lado e clique em &quot;Salvar e Ativar Estádio&quot;.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {stadiums.map((st) => {
                  const isActive = st.id === selectedStadiumId;
                  return (
                    <div
                      key={st.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        isActive ? 'bg-emerald-500/15 border-emerald-400' : 'bg-[#070d0b] border-white/10'
                      }`}
                    >
                      <button
                        onClick={() => {
                          setDraft({ ...st });
                          onSelectStadium(st.id);
                        }}
                        className="text-left flex-1 cursor-pointer"
                      >
                        <div className="text-sm font-bold text-white">{st.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono-tabular">
                          {st.capacity.toLocaleString('pt-BR')} · {st.city}
                        </div>
                      </button>
                      <button
                        onClick={() => onDeleteStadium(st.id)}
                        aria-label={`Excluir ${st.name}`}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Detailed Customization Controls */}
        <div className="lg:col-span-6 space-y-4">
          {/* Identity & Capacity */}
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-white">Estrutura &amp; Capacidade</h2>
              <button
                type="button"
                onClick={() => setShowWorldPicker(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5" />
                Escolher no Mapa-Múndi 3D
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Nome do Estádio</label>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Cidade / Estado</label>
                <input
                  type="text"
                  maxLength={28}
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">Capacidade de Público</span>
                <span className="font-mono-tabular font-bold text-amber-400">
                  {draft.capacity.toLocaleString('pt-BR')} lugares
                </span>
              </div>
              <input
                type="range"
                min={12000}
                max={85000}
                step={2000}
                value={draft.capacity}
                onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Arquitetura das Arquibancadas</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['arena_moderna', 'Arena Moderna (Cantos Fechados)'],
                    ['caldeirao_classico', 'Caldeirão Clássico'],
                    ['estadio_olimpico', 'Estádio Olímpico'],
                    ['alcapao_raiz', 'Alçapão Raiz (Pressão Próxima)'],
                  ] as [StadiumArchitecture, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setDraft({ ...draft, architecture: id })}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                      draft.architecture === id
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#060b09] text-slate-300 border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-xl bg-[#060b09] border border-emerald-400/25 p-3.5">
              <div>
                <label className="block text-xs font-bold text-emerald-300 mb-1.5">
                  Formato do Estádio (Redondo ↔ Quadrado)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['oval_redondo', 'Oval Redondo (Maracanã)'],
                      ['eliptico_moderno', 'Elíptico Moderno'],
                      ['misto_cantos_curvos', 'Misto (Cantos Curvos)'],
                      ['retangular_classico', 'Retangular Clássico'],
                    ] as [StadiumShape, string][]
                  ).map(([id, label]) => {
                    const active = (draft.stadiumShape ?? 'oval_redondo') === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            stadiumShape: id,
                            bowlRoundness: resolveDefaultRoundnessForShape(id),
                          })
                        }
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                          active
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#0b1410] text-slate-300 border-white/15'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-semibold">Arredondamento dos Cantos</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">
                    {Math.round((draft.bowlRoundness ?? 0.94) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={draft.bowlRoundness ?? 0.94}
                  onChange={(e) => setDraft({ ...draft, bowlRoundness: Number(e.target.value) })}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Quadrado</span>
                  <span>Cantos Suaves</span>
                  <span>Totalmente Redondo</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cobertura</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['cobertura_total', 'Total'],
                      ['cobertura_lateral', 'Lateral'],
                      ['aberto', 'Aberto'],
                    ] as [StadiumRoofStyle, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setDraft({ ...draft, roofStyle: id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        draft.roofStyle === id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Tipo de Refletor</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['torres_altas', 'Torres'],
                      ['anel_led', 'Anel LED'],
                      ['refletores_classicos', 'Clássica'],
                    ] as [StadiumFloodlightStyle, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setDraft({ ...draft, floodlightStyle: id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        draft.floodlightStyle === id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Iluminação Dinâmica &amp; Clima 3D
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LIGHTING_PRESET_OPTIONS.map((opt) => {
                  const active = (draft.defaultLighting ?? 'night') === opt.id;
                  const Icon =
                    opt.id === 'day' || opt.id === 'dawn_mist'
                      ? Sun
                      : opt.id === 'sunset' || opt.id === 'orange_dusk'
                      ? Sunset
                      : opt.id === 'heavy_rain'
                      ? CloudRain
                      : Moon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, defaultLighting: opt.id })}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-200 border-white/15 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold leading-tight">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </div>
                      <div
                        className={`text-[10px] leading-snug mt-0.5 line-clamp-1 ${
                          active ? 'text-slate-800' : 'text-slate-400'
                        }`}
                      >
                        {opt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Pitch & Detail Customization */}
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-white">Detalhes do Campo &amp; Cores</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Corte do Gramado</label>
                <select
                  value={draft.turfPattern}
                  onChange={(e) => setDraft({ ...draft, turfPattern: e.target.value as StadiumTurfPattern })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                >
                  <option value="listras_verticais">Listras Verticais Clássicas</option>
                  <option value="xadrez">Quadriculado Europeu / Arena</option>
                  <option value="diagonais">Faixas Diagonais</option>
                  <option value="anel_central">Anéis Concêntricos</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Tonalidade da Grama</label>
                <select
                  value={draft.turfShade}
                  onChange={(e) => setDraft({ ...draft, turfShade: e.target.value as StadiumTurfShade })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                >
                  <option value="esmeralda_vivo">Esmeralda Vivo (Padrão FIFA)</option>
                  <option value="verde_classico">Verde Clássico Brasileiro</option>
                  <option value="noturno_profundo">Verde Noturno Profundo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Entorno do Campo</label>
                <select
                  value={draft.trackType}
                  onChange={(e) => setDraft({ ...draft, trackType: e.target.value as StadiumTrackType })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                >
                  <option value="gramado_proximo">Gramado Sintético Próximo</option>
                  <option value="pista_atletica">Pista de Atletismo Olímpica</option>
                  <option value="tapete_escuro">Tapete Escuro Arena</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Lotação da Torcida</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    {Math.round(draft.crowdDensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={draft.crowdDensity}
                  onChange={(e) => setDraft({ ...draft, crowdDensity: Number(e.target.value) })}
                  className="w-full accent-emerald-500 mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Concreto / Cadeiras</label>
                <div className="flex gap-2">
                  {['#1e252b', '#27272a', '#1e3a5f', '#4c1d24'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setDraft({ ...draft, standColor: c })}
                      className={`w-6 h-6 rounded border-2 cursor-pointer ${
                        draft.standColor === c ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cor Destaque</label>
                <div className="flex gap-2">
                  {['#10b981', '#f59e0b', '#dc2626', '#0284c7'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setDraft({ ...draft, accentColor: c })}
                      className={`w-6 h-6 rounded border-2 cursor-pointer ${
                        draft.accentColor === c ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cor das Redes</label>
                <div className="flex gap-2">
                  {['#f8fafc', '#18181b', '#fbbf24', '#10b981'].map((c) => (
                    <button
                      key={c}
                      onClick={() => setDraft({ ...draft, netColor: c })}
                      className={`w-6 h-6 rounded border-2 cursor-pointer ${
                        draft.netColor === c ? 'border-emerald-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

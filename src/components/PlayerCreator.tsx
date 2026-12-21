import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Check,
  Footprints,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  CLUBS,
  CLUBS_BY_ID,
  CLUB_ONLY_COUNTRY_OPTIONS,
  ONLY_CLUBS,
  getTeamCountryKey,
  groupTeamsByCountry,
} from '../data/brazilianFootball';
import { computeOverallFromAttributes, customProfileToSquadPlayer } from '../data/careerUtils';
import { NATIONALITY_CATALOG, resolveNationalityEntry } from '../data/playerPassportUtils';
import {
  CELEBRATION_CATALOG,
  FC_PLAYSTYLES,
  RUNNING_STYLES,
  SHOOTING_STYLES,
  applySquadOverrides,
  getSquadPlayerKey,
  savePreferredCelebration,
  squadPlayerToOverride,
} from '../data/customization';
import {
  PlayerRig,
  animateArticulatedCharacter,
  buildPlayerRig,
} from '../engine/playerMeshBuilder';
import { createContactShadowTexture } from '../engine/proceduralTextures';
import {
  BeardStyle,
  BodyBuildType,
  CustomPlayerProfile,
  FcCelebrationStyle,
  FcPlayStyleId,
  HairStyle,
  PlayStyle,
  PlayerPosition,
  RunningStyleId,
  ShootingStyleId,
  SquadPlayerOverride,
} from '../types/football';
import { ClubCrest } from './ClubCrest';

interface PlayerCreatorProps {
  initialProfile: CustomPlayerProfile | null;
  squadOverrides: Record<string, SquadPlayerOverride>;
  onSave: (profile: CustomPlayerProfile) => void;
  onSaveOverride: (override: SquadPlayerOverride) => void;
  onResetOverride: (playerKey: string) => void;
  onBack: () => void;
}

const PLAYSTYLE_PRESETS: Record<
  PlayStyle,
  {
    label: string;
    desc: string;
    pos: PlayerPosition;
    fcPlayStyle: FcPlayStyleId;
    runningStyle: RunningStyleId;
    shootingStyle: ShootingStyleId;
    buildType: BodyBuildType;
    weightKg: number;
    muscleTone: number;
    attrs: CustomPlayerProfile['attributes'];
  }
> = {
  velocista: {
    label: 'Ponta Velocista',
    desc: 'Explosão nas pontas, dribles curtos e finalização em diagonal.',
    pos: 'ATA',
    fcPlayStyle: 'speed_dribbler',
    runningStyle: 'explosivo',
    shootingStyle: 'colocado',
    buildType: 'esguio',
    weightKg: 71,
    muscleTone: 76,
    attrs: { pace: 91, shooting: 79, passing: 75, dribbling: 88, defending: 42, physical: 71 },
  },
  maestro: {
    label: 'Camisa 10 Maestro',
    desc: 'Visão de jogo cirúrgica, passes milimétricos e bola parada letal.',
    pos: 'MEI',
    fcPlayStyle: 'incisive_pass',
    runningStyle: 'elegante',
    shootingStyle: 'trivela',
    buildType: 'atletico',
    weightKg: 73,
    muscleTone: 72,
    attrs: { pace: 77, shooting: 81, passing: 91, dribbling: 89, defending: 50, physical: 68 },
  },
  artilheiro: {
    label: 'Centroavante Matador',
    desc: 'Faro de gol na área, chute potente e jogo físico.',
    pos: 'ATA',
    fcPlayStyle: 'power_shot',
    runningStyle: 'potente',
    shootingStyle: 'bomba',
    buildType: 'musculoso',
    weightKg: 82,
    muscleTone: 86,
    attrs: { pace: 81, shooting: 92, passing: 72, dribbling: 79, defending: 38, physical: 84 },
  },
  motor: {
    label: 'Volante Moderno',
    desc: 'Onipresente na marcação e saída de bola qualificada.',
    pos: 'VOL',
    fcPlayStyle: 'quick_step',
    runningStyle: 'potente',
    shootingStyle: 'bomba',
    buildType: 'musculoso',
    weightKg: 81,
    muscleTone: 84,
    attrs: { pace: 79, shooting: 71, passing: 84, dribbling: 78, defending: 85, physical: 86 },
  },
  xerife: {
    label: 'Zagueiro Xerife',
    desc: 'Imposição aérea, desarme limpo e liderança defensiva.',
    pos: 'ZAG',
    fcPlayStyle: 'aerial_fortress',
    runningStyle: 'potente',
    shootingStyle: 'bomba',
    buildType: 'forte',
    weightKg: 91,
    muscleTone: 82,
    attrs: { pace: 75, shooting: 52, passing: 74, dribbling: 65, defending: 91, physical: 90 },
  },
};

const SKIN_OPTIONS = ['#f2c9ac', '#e0ac84', '#d89f78', '#c68b59', '#8c5533', '#5c341d'];
const HAIR_COLORS = ['#141210', '#38261a', '#7c5329', '#d4af37', '#cbd5e1', '#b91c1c'];
const BOOT_COLORS = ['#10b981', '#f59e0b', '#ef4444', '#38bdf8', '#f8fafc', '#111827'];
const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'fade', label: 'Degradê' },
  { id: 'short', label: 'Clássico' },
  { id: 'afro', label: 'Black Power' },
  { id: 'mohawk', label: 'Moicano' },
  { id: 'long', label: 'Longo' },
  { id: 'bald', label: 'Careca' },
];
const BEARD_STYLES: { id: BeardStyle; label: string }[] = [
  { id: 'none', label: 'Sem Barba' },
  { id: 'stubble', label: 'Por Fazer' },
  { id: 'goatee', label: 'Cavanhaque' },
  { id: 'full', label: 'Barba Cheia' },
];

const DEFAULT_PROFILE: CustomPlayerProfile = {
  name: 'Gabriel Rocha',
  number: 10,
  position: 'ATA',
  preferredFoot: 'Direito',
  playStyle: 'velocista',
  skinTone: '#c68b59',
  hairStyle: 'fade',
  hairColor: '#141210',
  beardStyle: 'stubble',
  bootColor: '#10b981',
  heightCm: 179,
  weightKg: 75,
  muscleTone: 74,
  buildType: 'atletico',
  attributes: { ...PLAYSTYLE_PRESETS.velocista.attrs },
  assignedClubId: 'flamengo',
  fcPlayStyle: 'finesse_shot',
  runningStyle: 'explosivo',
  shootingStyle: 'colocado',
  celebrationStyle: 'passinho_jamal',
  skillMoves: 5,
  weakFoot: 4,
  workRateAtt: 'Alto',
  workRateDef: 'Médio',
  birthCountryCode: 'BRA',
  birthCountryName: 'Brasil',
};

type PreviewAction = 'idle' | 'run' | 'shield' | 'trap' | 'skill' | 'duel' | 'kick' | 'celebrate';

export const PlayerCreator: React.FC<PlayerCreatorProps> = ({
  initialProfile,
  squadOverrides,
  onSave,
  onSaveOverride,
  onResetOverride,
  onBack,
}) => {
  const [studioMode, setStudioMode] = useState<'custom' | 'existing'>('custom');
  const [profile, setProfile] = useState<CustomPlayerProfile>({
    ...DEFAULT_PROFILE,
    ...(initialProfile ?? {}),
  });

  // Existing club player selection & override editor state
  const [existingClubId, setExistingClubId] = useState<string>(
    initialProfile?.assignedClubId ?? ONLY_CLUBS[0]?.id ?? 'flamengo'
  );
  const [existingCountryFilter, setExistingCountryFilter] = useState<string>('Todos');
  const [existingPlayerSearch, setExistingPlayerSearch] = useState('');
  const [selectedExistingKey, setSelectedExistingKey] = useState<string | null>(null);
  const [editingOverride, setEditingOverride] = useState<SquadPlayerOverride | null>(null);

  const [savedNotice, setSavedNotice] = useState(false);
  const [previewAction, setPreviewAction] = useState<PreviewAction>('run');
  const [autoSpin, setAutoSpin] = useState(true);

  const previewActionRef = useRef<PreviewAction>(previewAction);
  const autoSpinRef = useRef<boolean>(autoSpin);
  const currentStyleRef = useRef<{
    runningStyle: RunningStyleId;
    shootingStyle: ShootingStyleId;
    preferredFoot: 'Direito' | 'Esquerdo';
    celebrationStyle: FcCelebrationStyle;
  }>({
    runningStyle: 'explosivo',
    shootingStyle: 'colocado',
    preferredFoot: 'Direito',
    celebrationStyle: 'passinho_jamal',
  });

  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const rigContainerRef = useRef<THREE.Group | null>(null);
  const activeRigRef = useRef<PlayerRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const maxAnisoRef = useRef(1);
  const isSoftRef = useRef(false);
  const dragYawRef = useRef<{ dragging: boolean; lastX: number }>({ dragging: false, lastX: 0 });

  useEffect(() => {
    previewActionRef.current = previewAction;
  }, [previewAction]);
  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  const existingClub = CLUBS_BY_ID[existingClubId] ?? ONLY_CLUBS[0] ?? CLUBS[0];
  const existingSquadWithOverrides = useMemo(
    () => applySquadOverrides(existingClub.id, existingClub.squad, squadOverrides),
    [existingClub, squadOverrides]
  );

  // Sync default selected player when switching club or entering 'existing' mode
  useEffect(() => {
    const first = existingClub.squad[0];
    if (!first) return;
    const key = getSquadPlayerKey(existingClub.id, first, 0);
    setSelectedExistingKey(key);
    const existingOv = squadOverrides[key];
    setEditingOverride(existingOv ?? squadPlayerToOverride(existingClub.id, first, 0));
  }, [existingClub, squadOverrides]);

  const filteredExistingSquad = useMemo(() => {
    const q = existingPlayerSearch.trim().toLowerCase();
    return existingClub.squad
      .map((baseP, idx) => {
        const key = getSquadPlayerKey(existingClub.id, baseP, idx);
        const effP = existingSquadWithOverrides[idx] ?? baseP;
        return { key, idx, effP, hasOverride: Boolean(squadOverrides[key]) };
      })
      .filter(
        ({ effP }) =>
          !q ||
          effP.name.toLowerCase().includes(q) ||
          effP.position.toLowerCase().includes(q) ||
          String(effP.number).includes(q)
      );
  }, [existingClub, existingSquadWithOverrides, existingPlayerSearch, squadOverrides]);

  // Unified active preview data (Custom OR Existing player being edited!)
  const activeView = useMemo(() => {
    if (studioMode === 'existing' && editingOverride) {
      const ovr = computeOverallFromAttributes(editingOverride.attributes, editingOverride.position);
      const defaultWeight =
        editingOverride.buildType === 'robusto'
          ? 93
          : editingOverride.buildType === 'forte'
          ? 88
          : editingOverride.buildType === 'musculoso'
          ? 82
          : editingOverride.buildType === 'esguio'
          ? 68
          : 76;
      return {
        name: editingOverride.name,
        number: editingOverride.number,
        position: editingOverride.position,
        preferredFoot: editingOverride.preferredFoot,
        heightCm: editingOverride.heightCm,
        weightKg: editingOverride.weightKg ?? defaultWeight,
        muscleTone: editingOverride.muscleTone ?? Math.max(55, Math.min(95, editingOverride.attributes.physical)),
        buildType: editingOverride.buildType,
        skinTone: editingOverride.skinTone,
        hairStyle: editingOverride.hairStyle,
        hairColor: editingOverride.hairColor,
        beardStyle: editingOverride.beardStyle,
        bootColor: editingOverride.bootColor,
        clubId: editingOverride.clubId,
        fcPlayStyle: editingOverride.fcPlayStyle,
        runningStyle: editingOverride.runningStyle,
        shootingStyle: editingOverride.shootingStyle,
        celebrationStyle: editingOverride.celebrationStyle ?? 'passinho_jamal',
        skillMoves: editingOverride.skillMoves,
        weakFoot: editingOverride.weakFoot,
        workRateAtt: editingOverride.workRateAtt,
        workRateDef: editingOverride.workRateDef,
        attributes: editingOverride.attributes,
        ovr,
      };
    }
    const ovr = computeOverallFromAttributes(profile.attributes, profile.position);
    return {
      name: profile.name || 'Craque BR',
      number: profile.number,
      position: profile.position,
      preferredFoot: profile.preferredFoot,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg ?? 75,
      muscleTone: profile.muscleTone ?? 74,
      buildType: profile.buildType,
      skinTone: profile.skinTone,
      hairStyle: profile.hairStyle,
      hairColor: profile.hairColor,
      beardStyle: profile.beardStyle,
      bootColor: profile.bootColor,
      clubId: profile.assignedClubId,
      fcPlayStyle: profile.fcPlayStyle ?? 'finesse_shot',
      runningStyle: profile.runningStyle ?? 'explosivo',
      shootingStyle: profile.shootingStyle ?? 'colocado',
      celebrationStyle: profile.celebrationStyle ?? 'passinho_jamal',
      skillMoves: profile.skillMoves ?? 5,
      weakFoot: profile.weakFoot ?? 4,
      workRateAtt: profile.workRateAtt ?? 'Alto',
      workRateDef: profile.workRateDef ?? 'Médio',
      attributes: profile.attributes,
      ovr,
    };
  }, [studioMode, editingOverride, profile]);

  useEffect(() => {
    currentStyleRef.current = {
      runningStyle: activeView.runningStyle,
      shootingStyle: activeView.shootingStyle,
      preferredFoot: activeView.preferredFoot,
      celebrationStyle: activeView.celebrationStyle,
    };
  }, [activeView.runningStyle, activeView.shootingStyle, activeView.preferredFoot, activeView.celebrationStyle]);

  const totalPoints = useMemo(() => {
    const a = activeView.attributes;
    return a.pace + a.shooting + a.passing + a.dribbling + a.defending + a.physical;
  }, [activeView.attributes]);
  const maxPointPool = 520;
  const pointsLeft = maxPointPool - totalPoints;

  // Mount live 3D Studio Preview once
  useEffect(() => {
    const container = previewMountRef.current;
    if (!container) return;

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
    isSoftRef.current = isSoftwareGl;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07100c);
    scene.fog = new THREE.FogExp2(0x07100c, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0, 1.48, 3.9);
    camera.lookAt(0, 0.95, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x164e2e, 0.85);
    const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
    key.position.set(3, 5, 4);
    key.castShadow = !isSoftwareGl;
    const rim = new THREE.DirectionalLight(0x34d399, 1.0);
    rim.position.set(-3, 3, -3);
    scene.add(hemi, key, rim);

    // Pedestal
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0x1b6b2f, roughness: 0.85 })
    );
    turf.position.y = -0.07;
    turf.receiveShadow = !isSoftwareGl;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.03, 12, 40),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(turf, ring);

    const rigHolder = new THREE.Group();
    scene.add(rigHolder);
    rigContainerRef.current = rigHolder;

    let frameId = 0;
    let disposed = false;
    let gaitPhase = 0;
    let kickLoop = 0;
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
      const elapsed = clock.elapsedTime;
      if (autoSpinRef.current && !dragYawRef.current.dragging) {
        rigHolder.rotation.y += dt * 0.55;
      }
      const rig = activeRigRef.current;
      if (rig) {
        const mode = previewActionRef.current;
        if (mode === 'run') gaitPhase += dt * 11.5;
        if (mode === 'kick' || mode === 'trap' || mode === 'skill' || mode === 'duel') {
          kickLoop = (kickLoop + dt * 1.35) % 1;
        }
        animateArticulatedCharacter(rig, {
          dt,
          elapsed,
          speed: mode === 'run' ? 8.2 : mode === 'shield' ? 2.4 : 0,
          gaitPhase,
          mode,
          kickProgress: kickLoop,
          trapProgress: kickLoop,
          skillProgress: kickLoop,
          duelProgress: kickLoop,
          celebrationStyle: currentStyleRef.current.celebrationStyle,
          preferredFoot: currentStyleRef.current.preferredFoot,
          runningStyle: currentStyleRef.current.runningStyle,
          shootingStyle: currentStyleRef.current.shootingStyle,
        });
        if (rig.clothUniforms) {
          rig.clothUniforms.uClothTime.value = elapsed;
          rig.clothUniforms.uClothSpeed.value =
            mode === 'run' ? 0.95 : mode === 'kick' || mode === 'skill' ? 0.65 : mode === 'shield' || mode === 'duel' ? 0.4 : 0.14;
          rig.clothUniforms.uClothImpact.value = mode === 'kick' ? 0.35 : mode === 'shield' || mode === 'duel' ? 0.55 : 0;
        }
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragYawRef.current = { dragging: true, lastX: e.clientX };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragYawRef.current.dragging) return;
      const dx = e.clientX - dragYawRef.current.lastX;
      dragYawRef.current.lastX = e.clientX;
      rigHolder.rotation.y += dx * 0.012;
    };
    const onPointerUp = () => {
      dragYawRef.current.dragging = false;
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (disposed) return;
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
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
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D avatar rig whenever appearance, body build, or club kit changes
  useEffect(() => {
    const holder = rigContainerRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
    const club = CLUBS_BY_ID[activeView.clubId] ?? CLUBS[0];
    const syntheticProfile: CustomPlayerProfile = {
      name: activeView.name,
      number: activeView.number,
      position: activeView.position,
      preferredFoot: activeView.preferredFoot,
      playStyle: profile.playStyle,
      skinTone: activeView.skinTone,
      hairStyle: activeView.hairStyle,
      hairColor: activeView.hairColor,
      beardStyle: activeView.beardStyle,
      bootColor: activeView.bootColor,
      heightCm: activeView.heightCm,
      weightKg: activeView.weightKg,
      muscleTone: activeView.muscleTone,
      buildType: activeView.buildType,
      attributes: activeView.attributes,
      assignedClubId: activeView.clubId,
      fcPlayStyle: activeView.fcPlayStyle,
      runningStyle: activeView.runningStyle,
      shootingStyle: activeView.shootingStyle,
      skillMoves: activeView.skillMoves,
      weakFoot: activeView.weakFoot,
      workRateAtt: activeView.workRateAtt,
      workRateDef: activeView.workRateDef,
    };
    const squadPlayer = customProfileToSquadPlayer(syntheticProfile);
    const shadowTex = createContactShadowTexture();
    const rig = buildPlayerRig(squadPlayer, club.colors, shadowTex, maxAnisoRef.current, !isSoftRef.current, { club, kitChoice: 'home' });
    activeRigRef.current = rig;
    holder.add(rig.root);
  }, [activeView, profile.playStyle]);

  const [clubCountryFilter, setClubCountryFilter] = useState<string>('Todos');

  const clubGroups = useMemo(() => {
    const filterKey = studioMode === 'existing' ? existingCountryFilter : clubCountryFilter;
    const pool =
      filterKey === 'Todos'
        ? ONLY_CLUBS
        : ONLY_CLUBS.filter((c) => getTeamCountryKey(c) === filterKey);
    return groupTeamsByCountry(pool);
  }, [studioMode, existingCountryFilter, clubCountryFilter]);

  const patchActive = (patch: Partial<typeof activeView>) => {
    if (studioMode === 'existing' && editingOverride) {
      setEditingOverride({
        ...editingOverride,
        ...patch,
      });
    } else {
      setProfile((prev) => ({
        ...prev,
        ...patch,
      }));
    }
  };

  const applyPreset = (style: PlayStyle) => {
    const p = PLAYSTYLE_PRESETS[style];
    if (studioMode === 'existing' && editingOverride) {
      setEditingOverride({
        ...editingOverride,
        position: p.pos,
        fcPlayStyle: p.fcPlayStyle,
        runningStyle: p.runningStyle,
        shootingStyle: p.shootingStyle,
        buildType: p.buildType,
        weightKg: p.weightKg,
        muscleTone: p.muscleTone,
        attributes: { ...p.attrs },
      });
    } else {
      setProfile((prev) => ({
        ...prev,
        playStyle: style,
        position: p.pos,
        fcPlayStyle: p.fcPlayStyle,
        runningStyle: p.runningStyle,
        shootingStyle: p.shootingStyle,
        buildType: p.buildType,
        weightKg: p.weightKg,
        muscleTone: p.muscleTone,
        attributes: { ...p.attrs },
      }));
    }
  };

  const updateAttr = (key: keyof CustomPlayerProfile['attributes'], val: number) => {
    const clamped = Math.max(35, Math.min(99, val));
    if (studioMode === 'existing' && editingOverride) {
      setEditingOverride({
        ...editingOverride,
        attributes: { ...editingOverride.attributes, [key]: clamped },
      });
      return;
    }
    setProfile((prev) => {
      const currentVal = prev.attributes[key];
      const delta = clamped - currentVal;
      if (delta > 0 && pointsLeft - delta < 0) {
        return {
          ...prev,
          attributes: { ...prev.attributes, [key]: currentVal + Math.max(0, pointsLeft) },
        };
      }
      return {
        ...prev,
        attributes: { ...prev.attributes, [key]: clamped },
      };
    });
  };

  const handleSave = () => {
    if (studioMode === 'existing' && editingOverride) {
      onSaveOverride(editingOverride);
    } else {
      savePreferredCelebration(profile.celebrationStyle ?? 'passinho_jamal');
      onSave(profile);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const assignedClub = CLUBS_BY_ID[activeView.clubId] ?? CLUBS[0];
  const fcTraitObj = FC_PLAYSTYLES.find((t) => t.id === activeView.fcPlayStyle) ?? FC_PLAYSTYLES[0];
  const cardGradient =
    activeView.ovr >= 88
      ? 'from-amber-400/25 via-yellow-500/15 to-emerald-500/20 border-amber-400/70'
      : activeView.ovr >= 80
      ? 'from-emerald-400/25 via-teal-500/15 to-amber-500/15 border-emerald-400/60'
      : 'from-slate-300/20 via-slate-500/10 to-slate-800/30 border-slate-400/40';

  return (
    <div className="min-h-screen bg-[#060b09] text-slate-100 flex flex-col">
      {/* Top Bar (3-zone contract) */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#08100d]">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Menu
        </button>

        {/* Segmented Studio Switcher: Create Custom vs Edit Existing Club Players */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#050907] border border-white/10">
          <button
            type="button"
            onClick={() => setStudioMode('custom')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              studioMode === 'custom'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Meu Craque 3D
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('existing')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              studioMode === 'existing'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Editar Jogador Existente (FC Mobile)
          </button>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
        >
          {savedNotice ? <Check className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
          {savedNotice
            ? 'Salvo no Jogo!'
            : studioMode === 'existing'
            ? 'Salvar Jogador do Clube'
            : 'Salvar e Escalar'}
        </button>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        {/* Left: Live 3D Articulated Avatar + FC Mobile Card */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative h-[430px] rounded-xl overflow-hidden border border-white/10 bg-[#07100c]">
            <div ref={previewMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* FC Mobile Style Top-Left Shield Card Overlay */}
            <div
              className={`pointer-events-none absolute top-3.5 left-3.5 w-36 rounded-xl border bg-gradient-to-b ${cardGradient} p-2.5 shadow-xl`}
              style={{ backgroundColor: 'rgba(8, 15, 12, 0.9)' }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono-tabular font-black text-3xl text-amber-300 leading-none">
                    {activeView.ovr}
                  </div>
                  <div className="text-[11px] font-extrabold text-white tracking-wider mt-0.5">
                    {activeView.position}
                  </div>
                </div>
                <ClubCrest club={assignedClub} size={32} />
              </div>

              <div className="mt-2 pt-1.5 border-t border-white/15">
                <div className="font-display font-extrabold text-sm text-white truncate">
                  #{activeView.number} {activeView.name}
                </div>
                <div className="text-[10px] font-bold text-amber-300 truncate">
                  {fcTraitObj.label}
                </div>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-x-1 gap-y-0.5 text-[10px] font-mono-tabular">
                <div>
                  <span className="text-slate-400">RIT </span>
                  <span className="font-bold text-white">{activeView.attributes.pace}</span>
                </div>
                <div>
                  <span className="text-slate-400">FIN </span>
                  <span className="font-bold text-white">{activeView.attributes.shooting}</span>
                </div>
                <div>
                  <span className="text-slate-400">PAS </span>
                  <span className="font-bold text-white">{activeView.attributes.passing}</span>
                </div>
                <div>
                  <span className="text-slate-400">DRI </span>
                  <span className="font-bold text-white">{activeView.attributes.dribbling}</span>
                </div>
                <div>
                  <span className="text-slate-400">DEF </span>
                  <span className="font-bold text-white">{activeView.attributes.defending}</span>
                </div>
                <div>
                  <span className="text-slate-400">FÍS </span>
                  <span className="font-bold text-white">{activeView.attributes.physical}</span>
                </div>
              </div>
            </div>

            {/* Bottom Live Animation Tester Bar */}
            <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 bg-[#09120e]/95 border border-white/10 rounded-lg px-2.5 py-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['idle', 'Parado'],
                    ['run', 'Correndo'],
                    ['shield', 'Protegendo'],
                    ['trap', 'Dominando'],
                    ['skill', 'Drible'],
                    ['duel', 'Corpo'],
                    ['kick', 'Chutando'],
                    ['celebrate', 'Comemorando'],
                  ] as [PreviewAction, string][]
                ).map(([act, label]) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setPreviewAction(act)}
                    className={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      previewAction === act
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                  autoSpin
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {autoSpin ? 'Girando 360°' : 'Pausar Giro'}
              </button>
            </div>
          </div>

          {/* Existing Squad Selector when in 'existing' mode */}
          {studioMode === 'existing' && (
            <div className="rounded-xl border border-amber-400/35 bg-[#0b1410] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base text-amber-300 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Escolher Jogador Existente
                </h2>
                <select
                  aria-label="País do clube"
                  value={existingCountryFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setExistingCountryFilter(next);
                    if (next !== 'Todos') {
                      const first = ONLY_CLUBS.find((c) => getTeamCountryKey(c) === next);
                      if (first) setExistingClubId(first.id);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#060b09] border border-white/15 text-[11px] text-emerald-300"
                >
                  <option value="Todos">Todos Países</option>
                  {CLUB_ONLY_COUNTRY_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={existingClubId}
                onChange={(e) => setExistingClubId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-xs text-white"
              >
                {clubGroups.map((grp) => (
                  <optgroup key={grp.key} label={grp.label}>
                    {grp.teams.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (OVR {c.rating.ovr})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={existingPlayerSearch}
                  onChange={(e) => setExistingPlayerSearch(e.target.value)}
                  placeholder="Buscar jogador do elenco..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#060b09] border border-white/15 text-xs text-white"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredExistingSquad.map(({ key, idx, effP, hasOverride }) => {
                  const isSel = selectedExistingKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedExistingKey(key);
                        const baseP = existingClub.squad[idx];
                        setEditingOverride(
                          squadOverrides[key] ?? squadPlayerToOverride(existingClub.id, baseP, idx)
                        );
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-[#070d0b] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-tabular text-xs font-bold text-amber-400 w-6">
                          {effP.rating}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-400 w-7">
                          {effP.position}
                        </span>
                        <span className="text-xs font-semibold truncate">
                          #{effP.number} {effP.name}
                        </span>
                      </div>
                      {hasOverride && (
                        <span className="text-[10px] font-bold text-sky-300 shrink-0">Editado</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedExistingKey && squadOverrides[selectedExistingKey] && (
                <button
                  type="button"
                  onClick={() => onResetOverride(selectedExistingKey)}
                  className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Restaurar Jogador Original do Clube
                </button>
              )}
            </div>
          )}

          {/* Archetype Quick Presets */}
          <div className="rounded-xl border border-white/10 bg-[#0b1410] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Arquétipo Rápido
              </h2>
              {studioMode === 'custom' && (
                <button
                  type="button"
                  onClick={() => setProfile(DEFAULT_PROFILE)}
                  className="flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Resetar
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(PLAYSTYLE_PRESETS) as PlayStyle[]).map((key) => {
                const p = PLAYSTYLE_PRESETS[key];
                const active = studioMode === 'custom' && profile.playStyle === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#080f0c] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">{p.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: FC Mobile Style Editor (Identity, PlayStyle+, Movement/Shot, Body Build, Attributes) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Identity & Club */}
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5">
            <h2 className="font-display font-bold text-lg text-white mb-4">
              {studioMode === 'existing'
                ? `Editando Jogador de ${assignedClub.shortName}`
                : 'Identidade & Clube'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">Nome na Camisa</label>
                <input
                  type="text"
                  maxLength={24}
                  value={activeView.name}
                  onChange={(e) => patchActive({ name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Camisa Nº</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={activeView.number}
                  onChange={(e) =>
                    patchActive({ number: Math.max(1, Math.min(99, Number(e.target.value) || 10)) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Posição</label>
                <select
                  value={activeView.position}
                  onChange={(e) => patchActive({ position: e.target.value as PlayerPosition })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {(['ATA', 'MEI', 'VOL', 'LD', 'LE', 'ZAG', 'GOL'] as PlayerPosition[]).map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              {studioMode === 'custom' && (
                <div className="sm:col-span-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-400">
                      Clube Licenciado
                    </label>
                    <select
                      aria-label="Filtrar clube por país"
                      value={clubCountryFilter}
                      onChange={(e) => {
                        const next = e.target.value;
                        setClubCountryFilter(next);
                        if (next !== 'Todos') {
                          const first = ONLY_CLUBS.find((c) => getTeamCountryKey(c) === next);
                          if (first) setProfile((prev) => ({ ...prev, assignedClubId: first.id }));
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#060b09] border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 focus:outline-none"
                    >
                      <option value="Todos">Todos os Países ({CLUB_ONLY_COUNTRY_OPTIONS.length})</option>
                      {CLUB_ONLY_COUNTRY_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label} ({opt.count})
                        </option>
                      ))}
                    </select>
                  </div>
                  <select
                    value={profile.assignedClubId}
                    onChange={(e) => setProfile({ ...profile, assignedClubId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-400"
                  >
                    {clubGroups.map((grp) => (
                      <optgroup key={grp.key} label={grp.label}>
                        {grp.teams.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.countryName ?? c.state}) — OVR {c.rating.ovr}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              )}

              {studioMode === 'custom' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    País Natal (Nacionalidade de Origem)
                  </label>
                  <select
                    value={profile.birthCountryCode ?? 'BRA'}
                    onChange={(e) => {
                      const entry = resolveNationalityEntry(e.target.value);
                      setProfile((prev) => ({
                        ...prev,
                        birthCountryCode: entry.code,
                        birthCountryName: entry.name,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-sky-500/35 text-sm text-white focus:outline-none focus:border-sky-400"
                  >
                    {NATIONALITY_CATALOG.map((nat) => (
                      <option key={nat.code} value={nat.code}>
                        {nat.name} ({nat.code}) — {nat.continent}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Pé Preferido (Perna do Chute 3D)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Direito', 'Esquerdo'] as const).map((foot) => (
                    <button
                      key={foot}
                      type="button"
                      onClick={() => patchActive({ preferredFoot: foot })}
                      className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                        activeView.preferredFoot === foot
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {foot}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* FC Mobile Style: PlayStyle+, Running Style, Shooting Style, Skill Moves & Weak Foot */}
          <section className="rounded-xl border border-amber-400/25 bg-[#0b1410] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                Estilo FC Mobile · Jeito de Jogar, Correr &amp; Chutar
              </h2>
              <span className="text-xs font-semibold text-amber-300">{fcTraitObj.label}</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">
                Característica Especial (PlayStyle+)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FC_PLAYSTYLES.map((trait) => {
                  const active = activeView.fcPlayStyle === trait.id;
                  return (
                    <button
                      key={trait.id}
                      type="button"
                      onClick={() => patchActive({ fcPlayStyle: trait.id })}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-[#060b09] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-amber-300">{trait.tag}</div>
                      <div className="text-xs font-bold leading-tight mt-0.5">{trait.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Footprints className="w-3.5 h-3.5 text-emerald-400" />
                  Jeito de Correr (Braços &amp; Passada 3D)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {RUNNING_STYLES.map((rs) => (
                    <button
                      key={rs.id}
                      type="button"
                      onClick={() => {
                        patchActive({ runningStyle: rs.id });
                        setPreviewAction('run');
                      }}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        activeView.runningStyle === rs.id
                          ? 'bg-emerald-500/20 border-emerald-400 text-white'
                          : 'bg-[#060b09] border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{rs.label}</div>
                      <div className="text-[10px] text-slate-400 leading-tight">{rs.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-amber-400" />
                  Jeito de Chutar (Movimento &amp; Curva 3D)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {SHOOTING_STYLES.map((ss) => (
                    <button
                      key={ss.id}
                      type="button"
                      onClick={() => {
                        patchActive({ shootingStyle: ss.id });
                        setPreviewAction('kick');
                      }}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        activeView.shootingStyle === ss.id
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-[#060b09] border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{ss.label}</div>
                      <div className="text-[10px] text-slate-400 leading-tight">{ss.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Celebration Picker: Passinho do Jamal + Viral & Classic Dances */}
            <div className="pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Comemoração de Gol (Danças Virais &amp; Clássicas 3D)
                </label>
                <span className="text-[11px] font-semibold text-emerald-300">
                  {CELEBRATION_CATALOG.find((c) => c.id === activeView.celebrationStyle)?.label ?? 'Passinho do Jamal'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto pr-1">
                {CELEBRATION_CATALOG.map((cel) => {
                  const active = activeView.celebrationStyle === cel.id;
                  return (
                    <button
                      key={cel.id}
                      type="button"
                      onClick={() => {
                        patchActive({ celebrationStyle: cel.id });
                        savePreferredCelebration(cel.id);
                        setPreviewAction('celebrate');
                      }}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-[#060b09] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] font-extrabold text-amber-300 uppercase">
                          {cel.tag}
                        </span>
                        <span className="text-[9px] text-slate-400 truncate">
                          {cel.inspiredBy}
                        </span>
                      </div>
                      <div className="text-xs font-bold leading-tight mt-0.5 truncate">
                        {cel.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Fintas ★</label>
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => patchActive({ skillMoves: s })}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          s <= activeView.skillMoves ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Perna Ruim ★</label>
                <div className="flex items-center gap-1">
                  {([1, 2, 3, 4, 5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => patchActive({ weakFoot: s })}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          s <= activeView.weakFoot ? 'text-emerald-400 fill-emerald-400' : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dedicação ATA</label>
                <select
                  value={activeView.workRateAtt}
                  onChange={(e) => patchActive({ workRateAtt: e.target.value as 'Alto' | 'Médio' | 'Baixo' })}
                  className="w-full px-2 py-1.5 rounded bg-[#060b09] border border-white/15 text-xs text-white"
                >
                  <option value="Alto">Alto</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dedicação DEF</label>
                <select
                  value={activeView.workRateDef}
                  onChange={(e) => patchActive({ workRateDef: e.target.value as 'Alto' | 'Médio' | 'Baixo' })}
                  className="w-full px-2 py-1.5 rounded bg-[#060b09] border border-white/15 text-xs text-white"
                >
                  <option value="Alto">Alto</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo</option>
                </select>
              </div>
            </div>
          </section>

          {/* Physical Characteristics (Body Shape, Height, Weight, Muscles, Skin, Hair, Boots) */}
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5">
            <h2 className="font-display font-bold text-lg text-white mb-4">
              Físico, Altura, Peso &amp; Aparência
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-400">Altura</span>
                  <span className="font-mono-tabular font-bold text-white">{activeView.heightCm} cm</span>
                </div>
                <input
                  type="range"
                  min={162}
                  max={202}
                  value={activeView.heightCm}
                  onChange={(e) => patchActive({ heightCm: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />

                <div className="flex justify-between text-xs mt-3.5 mb-1.5">
                  <span className="text-slate-400">Peso Corporal</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">{activeView.weightKg} kg</span>
                </div>
                <input
                  type="range"
                  min={58}
                  max={106}
                  value={activeView.weightKg}
                  onChange={(e) => patchActive({ weightKg: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />

                <label className="block text-xs text-slate-400 mt-4 mb-1.5">Porte Físico (Estrutura 3D)</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['esguio', 'Magro', 67, 64],
                      ['atletico', 'Atlético', 75, 76],
                      ['musculoso', 'Musculoso', 82, 90],
                      ['forte', 'Forte', 88, 82],
                      ['robusto', 'Robusto', 94, 74],
                    ] as const
                  ).map(([id, label, recW, recM]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        patchActive({
                          buildType: id,
                          weightKg: recW,
                          muscleTone: recM,
                        })
                      }
                      className={`py-1.5 px-2 rounded border text-xs font-semibold cursor-pointer ${
                        activeView.buildType === id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex justify-between text-xs mt-3.5 mb-1.5">
                  <span className="text-slate-400">Massa &amp; Definição Muscular</span>
                  <span className="font-mono-tabular font-bold text-amber-300">{activeView.muscleTone}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={activeView.muscleTone}
                  onChange={(e) => patchActive({ muscleTone: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />

                <div className="flex justify-between text-xs mt-3.5 mb-1.5">
                  <span className="text-slate-400">Força Física (Disputa de Corpo)</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    {activeView.attributes.physical}
                  </span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={99}
                  value={activeView.attributes.physical}
                  onChange={(e) => updateAttr('physical', Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />

                <label className="block text-xs text-slate-400 mt-4 mb-1.5">Tom de Pele</label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {SKIN_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchActive({ skinTone: hex })}
                      aria-label={`Tom ${hex}`}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        activeView.skinTone === hex ? 'border-emerald-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Estilo de Cabelo</label>
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => patchActive({ hairStyle: hs.id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        activeView.hairStyle === hs.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>

                <label className="block text-xs text-slate-400 mb-1.5">Cor do Cabelo &amp; Barba</label>
                <div className="flex items-center gap-2 mb-3">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchActive({ hairColor: hex })}
                      aria-label={`Cabelo ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        activeView.hairColor === hex ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5 mb-3">
                  {BEARD_STYLES.map((bs) => (
                    <button
                      key={bs.id}
                      type="button"
                      onClick={() => patchActive({ beardStyle: bs.id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        activeView.beardStyle === bs.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {bs.label}
                    </button>
                  ))}
                </div>

                <label className="block text-xs text-slate-400 mb-1.5">Chuteira</label>
                <div className="flex items-center gap-2">
                  {BOOT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchActive({ bootColor: hex })}
                      aria-label={`Chuteira ${hex}`}
                      className={`w-6 h-6 rounded border-2 cursor-pointer ${
                        activeView.bootColor === hex ? 'border-white scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Skill Attributes */}
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg text-white">Atributos FC Mobile</h2>
              {studioMode === 'custom' ? (
                <span className="text-xs font-mono-tabular font-semibold text-amber-400">
                  Pontos Disponíveis: {Math.max(0, pointsLeft)}
                </span>
              ) : (
                <span className="text-xs font-mono-tabular font-semibold text-emerald-400">
                  OVR Calculado: {activeView.ovr}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
              {(
                [
                  ['pace', 'RIT · Velocidade'],
                  ['shooting', 'FIN · Finalização'],
                  ['passing', 'PAS · Passe & Visão'],
                  ['dribbling', 'DRI · Drible & Controle'],
                  ['defending', 'DEF · Desarme & Marcação'],
                  ['physical', 'FÍS · Físico & Vigor'],
                ] as [keyof CustomPlayerProfile['attributes'], string][]
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">{label}</span>
                    <span className="font-mono-tabular font-bold text-emerald-400">
                      {activeView.attributes[key]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={99}
                    value={activeView.attributes[key]}
                    onChange={(e) => updateAttr(key, Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

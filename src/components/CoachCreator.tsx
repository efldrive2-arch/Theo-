import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, Briefcase, Check, RotateCcw, Sparkles, UserCheck } from 'lucide-react';
import { CLUBS } from '../data/brazilianFootball';
import {
  COACH_OUTFIT_OPTIONS,
  COACH_SIDELINE_STYLES,
  DEFAULT_COACH_PROFILE,
} from '../data/customization';
import {
  PlayerRig,
  animateArticulatedCharacter,
  buildCoachRig,
} from '../engine/playerMeshBuilder';
import { createContactShadowTexture } from '../engine/proceduralTextures';
import {
  BeardStyle,
  CoachSidelineStyle,
  CustomCoachProfile,
  FormationId,
  HairStyle,
} from '../types/football';

interface CoachCreatorProps {
  initialProfile: CustomCoachProfile | null;
  onSave: (profile: CustomCoachProfile) => void;
  onBack: () => void;
}

const SKIN_OPTIONS = ['#f2c9ac', '#e0ac84', '#c68b59', '#8c5533', '#5c341d'];
const HAIR_COLORS = ['#141210', '#38261a', '#7c5329', '#cbd5e1', '#d4af37'];
const SUIT_COLORS = ['#0f172a', '#1e293b', '#1c1917', '#14532d', '#1e3a8a', '#450a0a'];
const ACCENT_COLORS = ['#10b981', '#fbbf24', '#ef4444', '#38bdf8', '#f8fafc'];

const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'fade', label: 'Degradê' },
  { id: 'short', label: 'Clássico' },
  { id: 'afro', label: 'Black Power' },
  { id: 'long', label: 'Longo' },
  { id: 'bald', label: 'Careca' },
];

const BEARD_STYLES: { id: BeardStyle; label: string }[] = [
  { id: 'none', label: 'Liso' },
  { id: 'stubble', label: 'Por Fazer' },
  { id: 'goatee', label: 'Cavanhaque' },
  { id: 'full', label: 'Barba Cheia' },
];

const FORMATIONS: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];

export const CoachCreator: React.FC<CoachCreatorProps> = ({
  initialProfile,
  onSave,
  onBack,
}) => {
  const [profile, setProfile] = useState<CustomCoachProfile>(initialProfile ?? DEFAULT_COACH_PROFILE);
  const [previewMode, setPreviewMode] = useState<'coach_sideline' | 'celebrate'>('coach_sideline');
  const [autoSpin, setAutoSpin] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const rigContainerRef = useRef<THREE.Group | null>(null);
  const coachRigRef = useRef<PlayerRig | null>(null);
  const isSoftRef = useRef(false);
  const modeRef = useRef<'coach_sideline' | 'celebrate'>(previewMode);
  const styleRef = useRef<CoachSidelineStyle>(profile.sidelineStyle);
  const spinRef = useRef(autoSpin);
  const dragRef = useRef<{ dragging: boolean; lastX: number }>({ dragging: false, lastX: 0 });

  useEffect(() => {
    modeRef.current = previewMode;
  }, [previewMode]);
  useEffect(() => {
    styleRef.current = profile.sidelineStyle;
  }, [profile.sidelineStyle]);
  useEffect(() => {
    spinRef.current = autoSpin;
  }, [autoSpin]);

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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d12);
    scene.fog = new THREE.FogExp2(0x070d12, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0, 1.48, 3.85);
    camera.lookAt(0, 0.96, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
    key.position.set(3, 5, 4);
    key.castShadow = !isSoftwareGl;
    const rim = new THREE.DirectionalLight(0xfbbf24, 0.9);
    rim.position.set(-3, 3, -3);
    scene.add(hemi, key, rim);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.15 })
    );
    base.position.y = -0.07;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.03, 12, 40),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45 })
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(base, ring);

    const rigHolder = new THREE.Group();
    scene.add(rigHolder);
    rigContainerRef.current = rigHolder;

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
      if (spinRef.current && !dragRef.current.dragging) {
        rigHolder.rotation.y += dt * 0.45;
      }
      if (coachRigRef.current) {
        animateArticulatedCharacter(coachRigRef.current, {
          dt,
          elapsed: clock.elapsedTime,
          speed: 0,
          gaitPhase: 0,
          mode: modeRef.current,
          sidelineStyle: styleRef.current,
        });
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const canvas = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragRef.current = { dragging: true, lastX: e.clientX };
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = e.clientX - dragRef.current.lastX;
      dragRef.current.lastX = e.clientX;
      rigHolder.rotation.y += dx * 0.012;
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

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
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const holder = rigContainerRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
    const colors = CLUBS[0].colors;
    const shadowTex = createContactShadowTexture();
    const rig = buildCoachRig(profile, colors, shadowTex, !isSoftRef.current);
    coachRigRef.current = rig;
    holder.add(rig.root);
  }, [profile]);

  const handleSave = () => {
    onSave(profile);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="min-h-screen bg-[#060b09] text-slate-100 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#08100d]">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Menu
        </button>

        <h1 className="font-display font-extrabold text-2xl tracking-wide text-white flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-amber-400" />
          Personalizar Técnico 3D
        </h1>

        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
        >
          {savedNotice ? <Check className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
          {savedNotice ? 'Técnico Salvo!' : 'Salvar Técnico'}
        </button>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        {/* Left: Live 3D Coach Sideline Studio */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative h-[430px] rounded-xl overflow-hidden border border-white/10 bg-[#070d12]">
            <div ref={previewMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            <div className="pointer-events-none absolute top-4 left-4 bg-[#09120e]/95 border border-amber-400/40 rounded-xl px-3.5 py-2.5">
              <div className="text-[10px] font-bold text-amber-400">
                ÁREA TÉCNICA · {profile.preferredFormation}
              </div>
              <div className="font-display font-extrabold text-xl text-white">
                {profile.name || 'Técnico Mundial'}
              </div>
              <div className="text-xs text-slate-400">
                {profile.heightCm} cm ·{' '}
                {COACH_SIDELINE_STYLES.find((s) => s.id === profile.sidelineStyle)?.label}
              </div>
            </div>

            <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 bg-[#09120e]/95 border border-white/10 rounded-lg px-2.5 py-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('coach_sideline')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewMode === 'coach_sideline'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  Comandando Time
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('celebrate')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewMode === 'celebrate'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  Comemorando Gol
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                  autoSpin
                    ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {autoSpin ? 'Girando 360°' : 'Parar Giro'}
              </button>
            </div>
          </div>

          {/* Sideline Gesture Behavior */}
          <div className="rounded-xl border border-white/10 bg-[#0b1410] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Jeito de Comandar na Beira do Campo
              </h2>
              <button
                type="button"
                onClick={() => setProfile(DEFAULT_COACH_PROFILE)}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resetar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COACH_SIDELINE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setProfile({ ...profile, sidelineStyle: st.id });
                    setPreviewMode('coach_sideline');
                  }}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                    profile.sidelineStyle === st.id
                      ? 'bg-amber-400/15 border-amber-400 text-white'
                      : 'bg-[#080f0c] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold">{st.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{st.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Identity, Outfit, Body Shape & Accessories */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5">
            <h2 className="font-display font-bold text-lg text-white mb-4">Identidade &amp; Esquema</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">Nome do Técnico</label>
                <input
                  type="text"
                  maxLength={28}
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Formação Favorita</label>
                <select
                  value={profile.preferredFormation}
                  onChange={(e) =>
                    setProfile({ ...profile, preferredFormation: e.target.value as FormationId })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#060b09] border border-white/15 text-sm text-white"
                >
                  {FORMATIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-white">Vestuário na Área Técnica</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COACH_OUTFIT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProfile({ ...profile, outfit: opt.id })}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    profile.outfit === opt.id
                      ? 'bg-emerald-500/15 border-emerald-400 text-white'
                      : 'bg-[#060b09] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cor do Terno / Jaqueta</label>
                <div className="flex items-center gap-2">
                  {SUIT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setProfile({ ...profile, suitColor: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        profile.suitColor === hex ? 'border-amber-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cor da Gravata / Detalhes</label>
                <div className="flex items-center gap-2">
                  {ACCENT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setProfile({ ...profile, accentColor: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        profile.accentColor === hex ? 'border-white scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-[#0b1410] p-5">
            <h2 className="font-display font-bold text-lg text-white mb-4">
              Jeito de Corpo, Rosto &amp; Acessórios
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-400">Altura</span>
                  <span className="font-mono-tabular font-bold text-white">{profile.heightCm} cm</span>
                </div>
                <input
                  type="range"
                  min={164}
                  max={198}
                  value={profile.heightCm}
                  onChange={(e) => setProfile({ ...profile, heightCm: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />

                <label className="block text-xs text-slate-400 mt-4 mb-1.5">Porte Físico</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['esguio', 'Esguio'],
                      ['atletico', 'Atlético'],
                      ['forte', 'Forte'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setProfile({ ...profile, buildType: id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        profile.buildType === id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="block text-xs text-slate-400 mt-4 mb-1.5">Tom de Pele</label>
                <div className="flex items-center gap-2.5">
                  {SKIN_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setProfile({ ...profile, skinTone: hex })}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        profile.skinTone === hex ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Cabelo</label>
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => setProfile({ ...profile, hairStyle: hs.id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        profile.hairStyle === hs.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 mb-3">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setProfile({ ...profile, hairColor: hex })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        profile.hairColor === hex ? 'border-amber-400 scale-110' : 'border-white/20'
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
                      onClick={() => setProfile({ ...profile, beardStyle: bs.id })}
                      className={`py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                        profile.beardStyle === bs.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#060b09] text-slate-300 border-white/15'
                      }`}
                    >
                      {bs.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, glasses: !profile.glasses })}
                    className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      profile.glasses
                        ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                        : 'bg-[#060b09] border-white/15 text-slate-300'
                    }`}
                  >
                    Óculos: {profile.glasses ? 'Sim' : 'Não'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, cap: !profile.cap })}
                    className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      profile.cap
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-[#060b09] border-white/15 text-slate-300'
                    }`}
                  >
                    Boné: {profile.cap ? 'Sim' : 'Não'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

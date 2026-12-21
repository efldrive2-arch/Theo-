import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CloudRain,
  Compass,
  Globe,
  MapPin,
  Music,
  Play,
  Search,
  Shield,
  Shirt,
  Sun,
  Sunset,
  Moon,
  Trophy,
  Users,
  VolumeX,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID, COMPETITIONS_BY_ID } from '../data/brazilianFootball';
import { DEFAULT_TACTICS, formatClubDivisionLabel, mergeCustomPlayerIntoSquad } from '../data/careerUtils';
import { BROADCAST_PROFILES, getClubAnthem, getClubKitColors } from '../data/clubCulture';
import { LIGHTING_PRESET_OPTIONS } from '../data/customCrestKitUtils';
import { audioSynth } from '../engine/audioSynth';
import {
  BroadcastStyle,
  Club,
  ContinentId,
  CustomPlayerProfile,
  CustomStadiumConfig,
  KitChoice,
  LightingPreset,
  MatchConfig,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

export type WorldGlobeMode = 'explore' | 'quick_match' | 'career_pick' | 'stadium_pick';

interface WorldGlobe3DProps {
  mode: WorldGlobeMode;
  title?: string;
  subtitle?: string;
  initialSelectedClubId?: string;
  initialAwayClubId?: string;
  customPlayer?: CustomPlayerProfile | null;
  customStadium?: CustomStadiumConfig | null;
  onBack: () => void;
  onSelectClub?: (club: Club) => void;
  onPlayClubStadium?: (club: Club) => void;
  onStartQuickMatch?: (config: MatchConfig) => void;
  onOpenAnthems?: (club?: Club) => void;
  onOpenCampus3D?: () => void;
  onCreateClub?: () => void;
}

const CONTINENT_FILTERS: { id: 'Todos' | ContinentId; label: string; lat: number; lng: number }[] = [
  { id: 'Todos', label: 'Planeta Todo', lat: 12, lng: -22 },
  { id: 'América do Sul', label: 'América do Sul', lat: -18, lng: -58 },
  { id: 'Europa', label: 'Europa', lat: 47, lng: 9 },
  { id: 'América do Norte', label: 'América do Norte', lat: 33, lng: -96 },
  { id: 'África', label: 'África', lat: 6, lng: 18 },
  { id: 'Ásia', label: 'Ásia & Oriente', lat: 30, lng: 98 },
  { id: 'Oceania', label: 'Oceania', lat: -27, lng: 145 },
];

const KIT_LABELS: { id: KitChoice; label: string }[] = [
  { id: 'home', label: '1º Titular' },
  { id: 'away', label: '2º Reserva' },
  { id: 'third', label: '3º Alt.' },
];

const GLOBE_RADIUS = 10;

// Lat/Lng to Three.js SphereGeometry coordinates (exact UV match)
function latLngToVector3(lat: number, lng: number, radius = GLOBE_RADIUS): THREE.Vector3 {
  const phi = (lng + 180) * (Math.PI / 180);
  const theta = (90 - lat) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// Detailed multi-point continent & major island polygons [lng, lat]
const WORLD_LANDMASS_POLYGONS: [number, number][][] = [
  // South America
  [
    [-81, 8], [-76, 11], [-71, 12], [-66, 10], [-61, 10], [-52, 5], [-49, 0],
    [-42, -3], [-35, -6], [-35, -10], [-39, -15], [-40, -21], [-44, -23],
    [-48, -26], [-50, -30], [-53, -34], [-58, -38], [-64, -41], [-67, -46],
    [-68, -53], [-72, -55], [-75, -51], [-73, -44], [-72, -37], [-71, -30],
    [-70, -18], [-77, -12], [-81, -5], [-80, 1], [-78, 5],
  ],
  // North & Central America
  [
    [-168, 65], [-162, 70], [-142, 70], [-126, 70], [-108, 68], [-94, 62],
    [-90, 56], [-80, 52], [-78, 62], [-64, 60], [-55, 52], [-61, 46], [-67, 45],
    [-71, 41], [-76, 36], [-80, 31], [-80, 25], [-83, 29], [-89, 30], [-97, 26],
    [-97, 20], [-90, 21], [-87, 21], [-88, 16], [-83, 14], [-83, 9], [-78, 8],
    [-80, 7], [-86, 11], [-92, 14], [-103, 18], [-106, 23], [-112, 28], [-115, 32],
    [-110, 23], [-117, 32], [-122, 37], [-124, 42], [-125, 49], [-131, 55],
    [-141, 60], [-152, 59], [-163, 56], [-166, 61],
  ],
  // Cuba & Hispaniola
  [[-85, 22], [-79, 22], [-74, 20], [-78, 20], [-83, 21]],
  [[-74, 19], [-68, 18], [-70, 20], [-74, 20]],
  // Greenland
  [
    [-70, 77], [-52, 82], [-20, 82], [-18, 74], [-34, 68], [-44, 60], [-52, 65],
    [-56, 72], [-68, 76],
  ],
  // Iceland
  [[-24, 65], [-14, 66], [-14, 64], [-23, 64]],
  // UK & Ireland
  [[-6, 50], [1.7, 51], [1.6, 53], [-1, 55], [-2, 58], [-6, 58], [-5, 54], [-4, 51]],
  [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  // Continental Europe (Iberia -> France -> Alps -> Italy -> Balkans -> East Europe -> Scandinavia)
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [8, 57], [11, 57],
    [10, 60], [5, 61], [12, 66], [20, 70], [30, 70], [28, 65], [22, 61], [24, 60],
    [28, 60], [18, 59], [16, 56], [19, 54], [24, 57], [28, 60], [34, 66], [42, 67],
    [55, 68], [60, 60], [55, 50], [45, 45], [38, 45], [32, 46], [29, 42], [26, 40],
    [23, 37], [20, 40], [16, 45], [13, 45], [16, 41], [18, 40], [15, 38], [12, 42],
    [9, 44], [5, 43], [3, 42], [0, 39], [-5, 36],
  ],
  // Sicily & Sardinia
  [[12, 38], [15.5, 38], [15, 36.7], [12.5, 37.5]],
  [[8.2, 41], [9.8, 41], [9.6, 39], [8.4, 39]],
  // Africa
  [
    [-6, 36], [10, 37], [12, 33], [22, 33], [32, 31], [35, 27], [40, 18], [43, 12],
    [51, 12], [49, 4], [41, -2], [40, -11], [35, -18], [33, -26], [28, -33],
    [18, -35], [15, -26], [12, -16], [12, -6], [9, 4], [3, 6], [-8, 5], [-16, 12],
    [-17, 15], [-16, 22], [-10, 30],
  ],
  // Madagascar
  [[49, -12], [50, -18], [47, -25], [44, -24], [45, -16]],
  // Arabian Peninsula, Middle East, Eurasia & Asia
  [
    [26, 40], [36, 41], [41, 41], [48, 42], [52, 45], [58, 54], [62, 68], [75, 72],
    [104, 77], [135, 72], [165, 68], [178, 66], [162, 58], [156, 51], [142, 54],
    [135, 44], [129, 35], [126, 38], [122, 39], [118, 39], [122, 31], [120, 24],
    [110, 20], [108, 12], [104, 9], [101, 13], [104, 2], [100, 5], [98, 15],
    [91, 22], [86, 19], [80, 13], [77, 8], [73, 18], [68, 23], [60, 25], [56, 26],
    [52, 24], [59, 22], [53, 16], [44, 13], [39, 22], [35, 29], [36, 36], [28, 36],
  ],
  // Sri Lanka
  [[80, 9.5], [81.8, 7.5], [80.2, 6], [79.8, 8]],
  // Japan (Kyushu, Honshu, Hokkaido)
  [[130, 31], [132, 34], [137, 35], [141, 36], [141, 41], [145, 43], [141, 45], [139, 39], [135, 36], [130, 34]],
  // Taiwan & Philippines
  [[120.2, 25], [121.9, 25], [121.2, 22], [120.2, 23]],
  [[120, 18], [123, 15], [126, 8], [124, 6], [120, 13]],
  // Sumatra, Java, Borneo, Sulawesi, New Guinea
  [[95, 5], [100, 2], [105, -5], [103, -6], [97, 1]],
  [[105, -6.2], [114, -7.8], [114, -8.5], [106, -7.2]],
  [[109, 1], [117, 6], [118, 1], [116, -3], [110, -3]],
  [[119, 1], [125, 1.5], [122, -4], [119, -5]],
  [[132, -1], [141, -3], [150, -10], [143, -9], [136, -5]],
  // Australia & Tasmania
  [
    [114, -22], [122, -17], [130, -12], [136, -12], [137, -15], [142, -11],
    [146, -18], [153, -26], [151, -34], [147, -38], [138, -36], [131, -32],
    [122, -34], [115, -34], [113, -27],
  ],
  [[145, -41], [148, -41], [147, -43.5], [145, -43]],
  // New Zealand
  [[172, -35], [178, -38], [175, -41], [173, -39]],
  [[171, -41], [174, -42], [169, -46], [166.5, -46], [170, -43]],
];

function createWorldEarthTextures(): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const W = 2048;
  const H = 1024;
  const toX = (lng: number) => ((lng + 180) / 360) * W;
  const toY = (lat: number) => ((90 - lat) / 180) * H;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d')!;

  // Rich oceanic bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0, '#0c233a');
  oceanGrad.addColorStop(0.15, '#071c33');
  oceanGrad.addColorStop(0.5, '#092746');
  oceanGrad.addColorStop(0.85, '#071a30');
  oceanGrad.addColorStop(1, '#0d2238');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle bathymetric continental shelf glow
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 148, 212, 0.24)';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  for (const poly of WORLD_LANDMASS_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const px = toX(lng);
      const py = toY(lat);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Latitude & longitude graticule lines
  ctx.strokeStyle = 'rgba(148, 197, 240, 0.08)';
  ctx.lineWidth = 1;
  for (let lng = -165; lng <= 165; lng += 15) {
    const x = toX(lng);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = toY(lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Equator highlight
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, toY(0));
  ctx.lineTo(W, toY(0));
  ctx.stroke();

  // Landmass biome gradient (polar frost -> temperate green -> subtropical arid/olive -> equatorial jungle -> southern temperate)
  const landGrad = ctx.createLinearGradient(0, 0, 0, H);
  landGrad.addColorStop(0, '#9cb6c9');
  landGrad.addColorStop(0.14, '#2a5a42');
  landGrad.addColorStop(0.28, '#215839');
  landGrad.addColorStop(0.39, '#5e6b40');
  landGrad.addColorStop(0.5, '#195432');
  landGrad.addColorStop(0.62, '#24633c');
  landGrad.addColorStop(0.76, '#396142');
  landGrad.addColorStop(0.92, '#506a64');
  landGrad.addColorStop(1, '#9ab2c4');

  for (const poly of WORLD_LANDMASS_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const px = toX(lng);
      const py = toY(lat);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = landGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Subtle Sahara / Arabia / Outback warm relief accents
  const aridSpots: [number, number, number, number][] = [
    [12, 24, 150, 52],   // Sahara
    [45, 24, 65, 36],    // Arabia
    [134, -24, 72, 40],  // Outback
    [-108, 36, 55, 32],  // Southwest US
  ];
  for (const [lng, lat, rx, ry] of aridSpots) {
    const cx = toX(lng);
    const cy = toY(lat);
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(148, 128, 78, 0.42)');
    g.addColorStop(1, 'rgba(148, 128, 78, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Roughness map (oceans semi-gloss, landmasses matte)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#383838';
  rctx.fillRect(0, 0, 1024, 512);
  rctx.fillStyle = '#cccccc';
  for (const poly of WORLD_LANDMASS_POLYGONS) {
    rctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const px = ((lng + 180) / 360) * 1024;
      const py = ((90 - lat) / 180) * 512;
      if (idx === 0) rctx.moveTo(px, py);
      else rctx.lineTo(px, py);
    });
    rctx.closePath();
    rctx.fill();
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.needsUpdate = true;

  return { albedo, roughness };
}

export const WorldGlobe3D: React.FC<WorldGlobe3DProps> = ({
  mode,
  title,
  subtitle,
  initialSelectedClubId,
  initialAwayClubId,
  customPlayer,
  customStadium,
  onBack,
  onSelectClub,
  onPlayClubStadium,
  onStartQuickMatch,
  onOpenAnthems,
  onOpenCampus3D,
  onCreateClub,
}) => {
  const defaultHomeClub = useMemo(() => {
    if (initialSelectedClubId && CLUBS_BY_ID[initialSelectedClubId]) {
      return CLUBS_BY_ID[initialSelectedClubId];
    }
    if (customPlayer?.assignedClubId && CLUBS_BY_ID[customPlayer.assignedClubId]) {
      return CLUBS_BY_ID[customPlayer.assignedClubId];
    }
    return CLUBS_BY_ID['flamengo'] ?? CLUBS[0];
  }, [initialSelectedClubId, customPlayer]);

  const defaultAwayClub = useMemo(() => {
    if (initialAwayClubId && CLUBS_BY_ID[initialAwayClubId]) {
      return CLUBS_BY_ID[initialAwayClubId];
    }
    return CLUBS_BY_ID['realmadrid'] ?? CLUBS_BY_ID['palmeiras'] ?? CLUBS[1];
  }, [initialAwayClubId]);

  const [continentFilter, setContinentFilter] = useState<'Todos' | ContinentId>('Todos');
  const [countryFilter, setCountryFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Club selection state
  const [selectedClubId, setSelectedClubId] = useState<string>(defaultHomeClub.id);
  const [awayClubId, setAwayClubId] = useState<string>(defaultAwayClub.id);
  const [pickingSlot, setPickingSlot] = useState<'home' | 'away'>('home');
  const [hoveredClub, setHoveredClub] = useState<Club | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  // Quick Match MatchConfig controls
  const [homeKit, setHomeKit] = useState<KitChoice>('home');
  const [awayKit, setAwayKit] = useState<KitChoice>('home');
  const [lighting, setLighting] = useState<LightingPreset>(customStadium?.defaultLighting ?? 'night');
  const [halfDuration, setHalfDuration] = useState<number>(75);
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');
  const [playingAnthemKey, setPlayingAnthemKey] = useState<string | null>(null);

  const selectedClub = CLUBS_BY_ID[selectedClubId] ?? defaultHomeClub;
  const awayClub = CLUBS_BY_ID[awayClubId] ?? defaultAwayClub;

  const countriesInContinent = useMemo(() => {
    const pool =
      continentFilter === 'Todos'
        ? CLUBS
        : CLUBS.filter((c) => (c.continent ?? 'América do Sul') === continentFilter);
    const map = new Map<string, string>();
    for (const c of pool) {
      const code = c.countryCode ?? 'BRA';
      const label = c.countryName ?? 'Brasil';
      if (!map.has(code)) map.set(code, label);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [continentFilter]);

  const filteredClubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CLUBS.filter((c) => {
      if (continentFilter !== 'Todos' && (c.continent ?? 'América do Sul') !== continentFilter) {
        return false;
      }
      if (countryFilter !== 'Todos' && (c.countryCode ?? 'BRA') !== countryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.stadium.toLowerCase().includes(q) ||
        (c.countryName?.toLowerCase().includes(q) ?? false) ||
        (c.leagueName?.toLowerCase().includes(q) ?? false) ||
        c.state.toLowerCase().includes(q)
      );
    }).sort((a, b) => b.rating.ovr - a.rating.ovr);
  }, [continentFilter, countryFilter, searchQuery]);

  // Refs for Three.js bridge
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const flyTargetRef = useRef<{ lat: number; lng: number; distance?: number } | null>({
    lat: selectedClub.lat ?? -22.9,
    lng: selectedClub.lng ?? -43.2,
    distance: 19.5,
  });
  const filteredClubsRef = useRef<Club[]>(filteredClubs);
  filteredClubsRef.current = filteredClubs;
  const pinRebuildRef = useRef<(() => void) | null>(null);
  const beaconUpdateRef = useRef<(() => void) | null>(null);

  const pickingSlotRef = useRef<'home' | 'away'>(pickingSlot);
  pickingSlotRef.current = pickingSlot;
  const modeRef = useRef<WorldGlobeMode>(mode);
  modeRef.current = mode;
  const selectedClubIdRef = useRef<string>(selectedClubId);
  selectedClubIdRef.current = selectedClubId;
  const awayClubIdRef = useRef<string>(awayClubId);
  awayClubIdRef.current = awayClubId;
  const onSelectClubRef = useRef(onSelectClub);
  onSelectClubRef.current = onSelectClub;

  const flyToCoordinates = (lat: number, lng: number, distance = 18.5) => {
    flyTargetRef.current = { lat, lng, distance };
  };

  const handleChooseClub = (club: Club, shouldFly = true) => {
    if (modeRef.current === 'quick_match') {
      if (pickingSlotRef.current === 'home') {
        setSelectedClubId(club.id);
      } else {
        setAwayClubId(club.id);
      }
    } else {
      setSelectedClubId(club.id);
      if (modeRef.current === 'career_pick') {
        onSelectClubRef.current?.(club);
      }
    }
    if (shouldFly && typeof club.lat === 'number' && typeof club.lng === 'number') {
      flyToCoordinates(club.lat, club.lng, 18.2);
    }
  };

  const handleChooseClubRef = useRef(handleChooseClub);
  handleChooseClubRef.current = handleChooseClub;

  // Rebuild instanced pins whenever filter changes
  useEffect(() => {
    pinRebuildRef.current?.();
  }, [filteredClubs]);

  // Update active beacon positions whenever selected home/away changes
  useEffect(() => {
    beaconUpdateRef.current?.();
  }, [selectedClubId, awayClubId, mode]);

  // Initialize Three.js 3D Globe
  useEffect(() => {
    const el = canvasHostRef.current;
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
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x03070c);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 260);
    const initVec = latLngToVector3(-15, -45, 22.5);
    camera.position.copy(initVec);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 13.4;
    controls.maxDistance = 34;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.85;
    controls.addEventListener('start', () => {
      flyTargetRef.current = null;
    });

    // Lighting
    const hemi = new THREE.HemisphereLight(0x9bd6ff, 0x0b1622, 0.85);
    const sun = new THREE.DirectionalLight(0xfff6e5, 2.1);
    sun.position.set(28, 22, 26);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rim.position.set(-28, -12, -24);
    scene.add(hemi, sun, rim);

    // Subtle deep-space starfield
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 68 + Math.random() * 55;
      const th = Math.acos(2 * Math.random() - 1);
      const ph = Math.random() * Math.PI * 2;
      starPos[i * 3] = r * Math.sin(th) * Math.cos(ph);
      starPos[i * 3 + 1] = r * Math.cos(th);
      starPos[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.28, transparent: true, opacity: 0.7 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Earth Globe
    const earthTextures = createWorldEarthTextures();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    earthTextures.albedo.anisotropy = maxAniso;
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTextures.albedo,
      roughnessMap: earthTextures.roughness,
      roughness: 0.86,
      metalness: 0.08,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);

    // Atmospheric Outer Halo Shell
    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.032, 48, 32);
    const atmoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    scene.add(atmoMesh);

    // Instanced Club Markers
    const maxPins = Math.max(CLUBS.length, 600);
    const pinGeo = new THREE.SphereGeometry(0.115, 10, 10);
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x0f172a,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.2,
    });
    const pinMesh = new THREE.InstancedMesh(pinGeo, pinMat, maxPins);
    pinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(pinMesh);

    // Dedicated Selected Home & Away 3D Beacons
    const createBeacon = (colorHex: number) => {
      const grp = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(0.2, 0.31, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;

      const spireGeo = new THREE.CylinderGeometry(0.035, 0.08, 0.65, 10);
      const spireMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.position.y = 0.36;

      grp.add(ring, spire);
      scene.add(grp);
      return grp;
    };

    const homeBeacon = createBeacon(0x10b981);
    const awayBeacon = createBeacon(0xf59e0b);
    const upAxis = new THREE.Vector3(0, 1, 0);

    let activeClubList: Club[] = filteredClubsRef.current;

    const rebuildPins = () => {
      activeClubList = filteredClubsRef.current;
      pinMesh.count = Math.min(activeClubList.length, maxPins);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();

      for (let i = 0; i < pinMesh.count; i++) {
        const c = activeClubList[i];
        const lat = typeof c.lat === 'number' ? c.lat : -15;
        const lng = typeof c.lng === 'number' ? c.lng : -47;
        const pos = latLngToVector3(lat, lng, GLOBE_RADIUS + 0.06);
        dummy.position.copy(pos);
        const importanceScale =
          c.rating.ovr >= 82 ? 1.45 : c.rating.ovr >= 75 ? 1.18 : c.isWorldClub ? 1.05 : 0.78;
        dummy.scale.setScalar(importanceScale);
        dummy.updateMatrix();
        pinMesh.setMatrixAt(i, dummy.matrix);

        col.set(c.colors.primary || '#10b981');
        // Brighten dark primary colors so every pin pops against dark oceans/land
        if (col.getHSL({ h: 0, s: 0, l: 0 }).l < 0.32) {
          col.set(c.colors.secondary && c.colors.secondary !== '#000000' ? c.colors.secondary : '#38bdf8');
        }
        pinMesh.setColorAt(i, col);
      }
      pinMesh.instanceMatrix.needsUpdate = true;
      if (pinMesh.instanceColor) pinMesh.instanceColor.needsUpdate = true;
    };

    const updateBeacons = () => {
      const hc = CLUBS_BY_ID[selectedClubIdRef.current];
      if (hc && typeof hc.lat === 'number' && typeof hc.lng === 'number') {
        const pos = latLngToVector3(hc.lat, hc.lng, GLOBE_RADIUS + 0.03);
        const normal = pos.clone().normalize();
        homeBeacon.position.copy(pos);
        homeBeacon.quaternion.setFromUnitVectors(upAxis, normal);
        homeBeacon.visible = true;
      } else {
        homeBeacon.visible = false;
      }

      const ac = CLUBS_BY_ID[awayClubIdRef.current];
      if (
        modeRef.current === 'quick_match' &&
        ac &&
        typeof ac.lat === 'number' &&
        typeof ac.lng === 'number'
      ) {
        const pos = latLngToVector3(ac.lat, ac.lng, GLOBE_RADIUS + 0.03);
        const normal = pos.clone().normalize();
        awayBeacon.position.copy(pos);
        awayBeacon.quaternion.setFromUnitVectors(upAxis, normal);
        awayBeacon.visible = true;
      } else {
        awayBeacon.visible = false;
      }
    };

    pinRebuildRef.current = rebuildPins;
    beaconUpdateRef.current = updateBeacons;
    rebuildPins();
    updateBeacons();

    // Pointer Interaction (raycast hover + click with 6px drag threshold)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverId: string | null = null;

    const pickPinAt = (clientX: number, clientY: number): Club | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(pinMesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        // Ensure pin isn't on the far occluded side of the globe
        const hitClub = activeClubList[hits[0].instanceId];
        if (!hitClub) return null;
        const globeHit = raycaster.intersectObject(earthMesh, false);
        if (globeHit.length > 0 && hits[0].distance > globeHit[0].distance + 0.15) {
          return null;
        }
        return hitClub;
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const club = pickPinAt(ev.clientX, ev.clientY);
      renderer.domElement.style.cursor = club ? 'pointer' : 'grab';
      if (club) {
        const rect = renderer.domElement.getBoundingClientRect();
        setHoverScreenPos({ x: ev.clientX - rect.left, y: ev.clientY - rect.top });
        if (lastHoverId !== club.id) {
          lastHoverId = club.id;
          setHoveredClub(club);
        }
      } else if (lastHoverId !== null) {
        lastHoverId = null;
        setHoveredClub(null);
        setHoverScreenPos(null);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (moved > 6) return;
      const club = pickPinAt(ev.clientX, ev.clientY);
      if (club) {
        handleChooseClubRef.current(club, true);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Animation loop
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

      if (flyTargetRef.current) {
        const ft = flyTargetRef.current;
        const desiredPos = latLngToVector3(ft.lat, ft.lng, ft.distance ?? 18.5);
        const currentLen = camera.position.length() || 20;
        const desiredLen = desiredPos.length();
        const nextLen = THREE.MathUtils.damp(currentLen, desiredLen, 5.2, dt);
        const dirCurrent = camera.position.clone().normalize();
        const dirTarget = desiredPos.clone().normalize();
        const alpha = 1 - Math.exp(-5.2 * dt);
        dirCurrent.lerp(dirTarget, alpha).normalize();
        camera.position.copy(dirCurrent.multiplyScalar(nextLen));
        if (dirCurrent.angleTo(dirTarget) < 0.012 && Math.abs(nextLen - desiredLen) < 0.12) {
          flyTargetRef.current = null;
        }
      }

      controls.update();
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      earthTextures.albedo.dispose();
      earthTextures.roughness.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      pinGeo.dispose();
      pinMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleToggleAnthem = async (club: Club) => {
    const anthem = getClubAnthem(club);
    const key = anthem.audioKey ?? club.id;
    if (playingAnthemKey === key) {
      audioSynth.stopAnthem();
      setPlayingAnthemKey(null);
      return;
    }
    setPlayingAnthemKey(key);
    await audioSynth.playRealAnthem({
      audioKey: key,
      query: `${club.name} anthem`,
      melodyHz: anthem.melodyHz,
      bpm: anthem.bpm,
      preferSynth: anthem.preferSynth,
    });
  };

  const handleLaunchQuickMatch = () => {
    if (!onStartQuickMatch) return;
    const comp =
      COMPETITIONS_BY_ID[selectedClub.leagueId ?? ''] ??
      (selectedClub.isWorldClub
        ? COMPETITIONS_BY_ID['world_club_world_cup']
        : COMPETITIONS_BY_ID['brasileirao_a']);
    const customSquad =
      customPlayer && customPlayer.assignedClubId === selectedClub.id
        ? mergeCustomPlayerIntoSquad(selectedClub.squad, customPlayer)
        : undefined;

    onStartQuickMatch({
      homeClub: selectedClub,
      awayClub,
      competition: comp,
      lighting,
      halfDurationSeconds: halfDuration,
      homeTactics: DEFAULT_TACTICS,
      homeKit,
      awayKit,
      broadcastStyle,
      enableCeremony: true,
      customHomeSquad: customSquad,
      customStadium: customStadium ?? null,
      sourceMode: 'quick',
    });
  };

  const headerTitle =
    title ??
    (mode === 'quick_match'
      ? 'Partida Rápida Mundial · Mapa-Múndi 3D'
      : mode === 'career_pick'
      ? 'Modo Carreira Mundial · Escolha no Planeta 3D'
      : mode === 'stadium_pick'
      ? 'Escolher Clube & Cidade no Mapa-Múndi 3D'
      : 'Mapa-Múndi 3D do Futebol Mundial');

  const headerSubtitle =
    subtitle ??
    `${filteredClubs.length} clubes licenciados exibidos nos 6 continentes · Gire o planeta e clique em qualquer ponto`;

  const homeKitColors = getClubKitColors(selectedClub, homeKit);
  const awayKitColors = getClubKitColors(awayClub, awayKit);

  return (
    <div className="relative w-full min-h-screen lg:h-screen bg-[#03070c] text-slate-100 overflow-y-auto lg:overflow-hidden flex flex-col">
      {/* Top Bar (opaque dark bar, zero backdrop-filter over canvas) */}
      <header className="shrink-0 z-20 bg-[#070d12] border-b border-white/10 px-4 sm:px-6 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                audioSynth.stopAnthem();
                onBack();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                <h1 className="font-display font-extrabold text-lg sm:text-xl text-white truncate">
                  {headerTitle}
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 truncate">{headerSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'career_pick' && onCreateClub && (
              <button
                type="button"
                onClick={onCreateClub}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Shield className="w-3.5 h-3.5" />
                Criar Meu Clube
              </button>
            )}
            {onOpenCampus3D && mode === 'explore' && (
              <button
                type="button"
                onClick={onOpenCampus3D}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1922] hover:bg-[#132533] border border-emerald-400/35 text-xs font-semibold text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-3.5 h-3.5" />
                Campus 3D (A Pé)
              </button>
            )}
            {onOpenAnthems && (
              <button
                type="button"
                onClick={() => onOpenAnthems(selectedClub)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1922] hover:bg-[#132533] border border-amber-400/35 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Music className="w-3.5 h-3.5" />
                Hinos do Futebol
              </button>
            )}
          </div>
        </div>

        {/* Continent & Search Filter Strip */}
        <div className="max-w-[1600px] mx-auto mt-2.5 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {CONTINENT_FILTERS.map((cont) => (
              <button
                key={cont.id}
                type="button"
                onClick={() => {
                  setContinentFilter(cont.id);
                  setCountryFilter('Todos');
                  flyToCoordinates(cont.lat, cont.lng, cont.id === 'Todos' ? 22.5 : 17.5);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  continentFilter === cont.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#0d151c] border border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {cont.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por país"
            value={countryFilter}
            onChange={(e) => {
              const nextCode = e.target.value;
              setCountryFilter(nextCode);
              if (nextCode !== 'Todos') {
                const sample = CLUBS.find((c) => (c.countryCode ?? 'BRA') === nextCode);
                if (sample && typeof sample.lat === 'number' && typeof sample.lng === 'number') {
                  flyToCoordinates(sample.lat, sample.lng, 16.5);
                }
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-[#0d151c] border border-white/12 text-[11px] text-white"
          >
            <option value="Todos">Todos os Países ({countriesInContinent.length})</option>
            {countriesInContinent.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>

          <div className="relative ml-auto min-w-[210px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Clube, país, liga ou cidade..."
              className="w-full pl-8 pr-3 py-1 rounded-lg bg-[#0d151c] border border-white/12 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>
      </header>

      {/* Main 3D Globe Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 relative">
        {/* Left Compact Directory */}
        <aside className="lg:col-span-3 bg-[#070d12] border-r border-white/10 flex flex-col min-h-0 max-h-[240px] lg:max-h-none">
          <div className="px-3.5 py-2.5 border-b border-white/8 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-bold uppercase tracking-wider text-slate-300">
              Clubes no Globo ({filteredClubs.length})
            </span>
            {mode === 'quick_match' && (
              <span className={pickingSlot === 'home' ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                Definindo: {pickingSlot === 'home' ? 'Mandante' : 'Visitante'}
              </span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredClubs.slice(0, 220).map((club) => {
              const isHomeSel = club.id === selectedClub.id;
              const isAwaySel = mode === 'quick_match' && club.id === awayClub.id;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => handleChooseClub(club, true)}
                  className={`w-full flex items-center justify-between gap-2 p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    isHomeSel
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                      : isAwaySel
                      ? 'bg-amber-400/15 border-amber-400/60 text-white'
                      : 'bg-[#0b131a] border-white/5 hover:border-white/20 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ClubCrest club={club} size={26} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{club.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {club.countryName ?? 'Brasil'} · {formatClubDivisionLabel(club)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-tabular text-xs font-extrabold text-amber-400">
                      {club.rating.ovr}
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredClubs.length > 220 && (
              <div className="text-[10px] text-center text-slate-500 py-2">
                Use o filtro ou busca acima para refinar os {filteredClubs.length} clubes.
              </div>
            )}
            {filteredClubs.length === 0 && (
              <div className="text-xs text-center text-slate-400 py-6">
                Nenhum clube encontrado para esse filtro.
              </div>
            )}
          </div>
        </aside>

        {/* Center 3D Earth Globe Viewport */}
        <div className="lg:col-span-5 xl:col-span-6 relative min-h-[340px] bg-[#03070c]">
          <div ref={canvasHostRef} className="w-full h-full" />

          {webglLost && (
            <div className="absolute inset-0 bg-[#04090e] flex flex-col items-center justify-center p-6 text-center z-30">
              <Globe className="w-10 h-10 text-amber-400 mb-2" />
              <div className="font-bold text-white">Contexto 3D reiniciando</div>
              <p className="text-xs text-slate-400 mt-1">
                Você também pode selecionar qualquer clube diretamente na lista ao lado.
              </p>
            </div>
          )}

          {/* Hover Tooltip (no backdrop-filter over canvas) */}
          {hoveredClub && hoverScreenPos && (
            <div
              className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-[#070d12]/95 border border-white/20 shadow-xl flex items-center gap-2.5 max-w-[260px]"
              style={{
                left: Math.min(Math.max(hoverScreenPos.x + 14, 12), 420),
                top: Math.max(hoverScreenPos.y - 48, 12),
              }}
            >
              <ClubCrest club={hoveredClub} size={26} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{hoveredClub.name}</div>
                <div className="text-[10px] text-emerald-300 truncate">
                  {hoveredClub.city}, {hoveredClub.countryName ?? 'Brasil'} · OVR {hoveredClub.rating.ovr}
                </div>
              </div>
            </div>
          )}

          {/* Bottom-left Globe Controls Hint */}
          <div className="pointer-events-none absolute bottom-3 left-3 bg-[#070d12]/92 border border-white/12 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Arraste para girar o planeta · Scroll para zoom · Clique no pino para escolher</span>
          </div>
        </div>

        {/* Right Action / Match / Selection Panel */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-[#070d12] border-l border-white/10 p-4 overflow-y-auto space-y-4">
          {mode === 'quick_match' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Confronto Mundial 3D
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const prevHome = selectedClub.id;
                    setSelectedClubId(awayClub.id);
                    setAwayClubId(prevHome);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  Inverter Mando
                </button>
              </div>

              {/* Active Slot Switcher */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPickingSlot('home');
                    if (typeof selectedClub.lat === 'number' && typeof selectedClub.lng === 'number') {
                      flyToCoordinates(selectedClub.lat, selectedClub.lng, 18.5);
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    pickingSlot === 'home'
                      ? 'bg-emerald-500/15 border-emerald-400'
                      : 'bg-[#0b131a] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-emerald-400 mb-1">
                    Mandante {pickingSlot === 'home' ? '(Selecionando)' : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    <ClubCrest club={selectedClub} size={30} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{selectedClub.shortName}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {selectedClub.countryName ?? 'Brasil'} · {selectedClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPickingSlot('away');
                    if (typeof awayClub.lat === 'number' && typeof awayClub.lng === 'number') {
                      flyToCoordinates(awayClub.lat, awayClub.lng, 18.5);
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    pickingSlot === 'away'
                      ? 'bg-amber-400/15 border-amber-400'
                      : 'bg-[#0b131a] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-amber-400 mb-1">
                    Visitante {pickingSlot === 'away' ? '(Selecionando)' : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    <ClubCrest club={awayClub} size={30} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{awayClub.shortName}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {awayClub.countryName ?? 'Brasil'} · {awayClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Kits Preview & Selection */}
              <div className="p-3 rounded-xl bg-[#0b131a] border border-white/10 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                  <span className="flex items-center gap-1">
                    <Shirt className="w-3.5 h-3.5 text-emerald-400" />
                    Uniformes em Campo
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs border border-white/25" style={{ backgroundColor: homeKitColors.primary }} />
                    <span className="text-slate-500">x</span>
                    <span className="w-3 h-3 rounded-xs border border-white/25" style={{ backgroundColor: awayKitColors.primary }} />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] text-emerald-400 font-semibold mb-1 truncate">
                      {selectedClub.shortName}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {KIT_LABELS.map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setHomeKit(k.id)}
                          className={`py-1 rounded border flex flex-col items-center cursor-pointer ${
                            homeKit === k.id
                              ? 'bg-emerald-500/20 border-emerald-400'
                              : 'bg-[#070d12] border-white/10'
                          }`}
                        >
                          <KitPreviewSvg club={selectedClub} kitChoice={k.id} size="sm" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-amber-400 font-semibold mb-1 truncate">
                      {awayClub.shortName}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {KIT_LABELS.map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setAwayKit(k.id)}
                          className={`py-1 rounded border flex flex-col items-center cursor-pointer ${
                            awayKit === k.id
                              ? 'bg-amber-400/20 border-amber-400'
                              : 'bg-[#070d12] border-white/10'
                          }`}
                        >
                          <KitPreviewSvg club={awayClub} kitChoice={k.id} size="sm" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Lighting, Duration & Broadcast */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {LIGHTING_PRESET_OPTIONS.map((opt) => {
                    const Icon =
                      opt.id === 'heavy_rain'
                        ? CloudRain
                        : opt.id === 'night'
                        ? Moon
                        : opt.id === 'sunset' || opt.id === 'orange_dusk'
                        ? Sunset
                        : Sun;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.description}
                        onClick={() => setLighting(opt.id)}
                        className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                          lighting === opt.id
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                            : 'bg-[#0b131a] border-white/10 text-slate-300'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {[60, 75, 110].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setHalfDuration(sec)}
                      className={`py-1.5 rounded-lg font-mono-tabular text-[11px] font-bold border cursor-pointer ${
                        halfDuration === sec
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#0b131a] border-white/10 text-slate-300'
                      }`}
                    >
                      {sec}s / tempo
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Transmissão TV"
                  value={broadcastStyle}
                  onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0b131a] border border-white/12 text-xs text-white"
                >
                  {Object.values(BROADCAST_PROFILES).map((b) => (
                    <option key={b.id} value={b.id}>
                      Transmissão: {b.badgeText} · {b.name.split('(')[0].trim()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-2.5 rounded-lg bg-[#0b131a] border border-white/8 text-[11px] text-slate-300">
                <div className="font-bold text-white truncate">Estádio: {selectedClub.stadium}</div>
                <div className="text-slate-400 truncate">
                  {selectedClub.city}, {selectedClub.countryName ?? selectedClub.state} · {selectedClub.capacity.toLocaleString('pt-BR')} lugares
                </div>
              </div>

              <button
                type="button"
                onClick={handleLaunchQuickMatch}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm tracking-wide cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Iniciar Partida 3D
              </button>
            </>
          ) : (
            <>
              {/* Explore / Career Pick / Stadium Pick Card */}
              <div className="p-4 rounded-xl bg-[#0b131a] border border-white/10 space-y-3">
                <div className="flex items-center gap-3">
                  <ClubCrest club={selectedClub} size={50} />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 truncate">
                      {selectedClub.countryName ?? 'Brasil'} · {formatClubDivisionLabel(selectedClub)}
                    </div>
                    <h2 className="font-display font-extrabold text-xl text-white truncate">
                      {selectedClub.name}
                    </h2>
                    <div className="text-xs text-slate-400 truncate">
                      {selectedClub.city} · {selectedClub.continent ?? 'América do Sul'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="p-2 rounded-lg bg-[#070d12] border border-white/8 text-center">
                    <div className="text-[10px] text-slate-400">OVR</div>
                    <div className="font-mono-tabular font-extrabold text-base text-amber-400">
                      {selectedClub.rating.ovr}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#070d12] border border-white/8 text-center">
                    <div className="text-[10px] text-slate-400">ATQ</div>
                    <div className="font-mono-tabular font-extrabold text-base text-emerald-400">
                      {selectedClub.rating.att}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#070d12] border border-white/8 text-center">
                    <div className="text-[10px] text-slate-400">DEF</div>
                    <div className="font-mono-tabular font-extrabold text-base text-sky-400">
                      {selectedClub.rating.def}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-around py-2 rounded-lg bg-[#070d12] border border-white/8">
                  <div className="flex flex-col items-center">
                    <KitPreviewSvg club={selectedClub} kitChoice="home" size="sm" />
                    <span className="text-[10px] text-slate-400 mt-1">Titular</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <KitPreviewSvg club={selectedClub} kitChoice="away" size="sm" />
                    <span className="text-[10px] text-slate-400 mt-1">Reserva</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <KitPreviewSvg club={selectedClub} kitChoice="third" size="sm" />
                    <span className="text-[10px] text-slate-400 mt-1">3º Kit</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#070d12] border border-white/8 text-xs space-y-1">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{selectedClub.stadium}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular">
                    Capacidade: {selectedClub.capacity.toLocaleString('pt-BR')} lugares
                  </div>
                </div>
              </div>

              {/* Key Squad Stars */}
              <div className="p-3.5 rounded-xl bg-[#0b131a] border border-white/10 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  Principais Jogadores
                </div>
                <div className="space-y-1.5">
                  {selectedClub.squad
                    .slice()
                    .sort((a, b) => b.rating - a.rating)
                    .slice(0, 4)
                    .map((p) => (
                      <div
                        key={`${selectedClub.id}-${p.number}-${p.name}`}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#070d12] border border-white/8"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PlayerAvatarPhoto
                            name={p.name}
                            clubName={selectedClub.name}
                            number={p.number}
                            primaryColor={selectedClub.colors.primary}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{p.name}</div>
                            <div className="text-[10px] text-slate-400">{p.position} · #{p.number}</div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-amber-400 ml-2">
                          {p.rating}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Mode-Specific Primary CTAs */}
              <div className="space-y-2">
                {(mode === 'career_pick' || mode === 'stadium_pick') && onSelectClub && (
                  <button
                    type="button"
                    onClick={() => onSelectClub(selectedClub)}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Check className="w-4 h-4" />
                    {mode === 'stadium_pick'
                      ? 'Aplicar Estádio & Cidade do Clube'
                      : `Confirmar ${selectedClub.shortName}`}
                  </button>
                )}

                {mode === 'explore' && onPlayClubStadium && (
                  <button
                    type="button"
                    onClick={() => onPlayClubStadium(selectedClub)}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Jogar Neste Estádio
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleToggleAnthem(selectedClub)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0d1922] hover:bg-[#142634] border border-amber-400/35 text-xs font-bold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {playingAnthemKey === (getClubAnthem(selectedClub).audioKey ?? selectedClub.id) ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      Parar Hino do Clube
                    </>
                  ) : (
                    <>
                      <Music className="w-4 h-4" />
                      Ouvir Hino de {selectedClub.shortName}
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
};

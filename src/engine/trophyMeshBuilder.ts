import * as THREE from 'three';
import { TrophyTier } from '../types/football';

export type TrophyStyle =
  | 'world_cup'
  | 'libertadores'
  | 'champions'
  | 'brasileirao'
  | 'copa_brasil'
  | 'estadual';

export interface TrophyBuildOptions {
  competitionName: string;
  shortCompetition: string;
  clubShortName: string;
  year: number;
  tier: TrophyTier;
  accentColor?: string;
  maxAnisotropy?: number;
}

export function resolveTrophyStyle(
  competitionName: string,
  shortCompetition: string,
  tier: TrophyTier
): TrophyStyle {
  const txt = `${competitionName} ${shortCompetition}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    tier === 'mundial' ||
    txt.includes('mundial') ||
    txt.includes('copa do mundo') ||
    txt.includes('world cup') ||
    txt.includes('intercontinental') ||
    txt.includes('copa rio')
  ) {
    return 'world_cup';
  }
  if (
    txt.includes('libertadores') ||
    txt.includes('sul-americana') ||
    txt.includes('sul americana') ||
    txt.includes('recopa') ||
    txt.includes('mercosul') ||
    txt.includes('conmebol')
  ) {
    return 'libertadores';
  }
  if (
    txt.includes('champions') ||
    txt.includes('uefa') ||
    txt.includes('europa') ||
    txt.includes('conference') ||
    txt.includes('premier') ||
    txt.includes('laliga') ||
    txt.includes('bundesliga') ||
    txt.includes('serie a it') ||
    txt.includes('ligue 1') ||
    tier === 'continental'
  ) {
    return 'champions';
  }
  if (
    txt.includes('brasileirao') ||
    txt.includes('serie a') ||
    txt.includes('serie b') ||
    txt.includes('serie c') ||
    txt.includes('serie d') ||
    txt.includes('taca brasil') ||
    txt.includes('supercopa')
  ) {
    return 'brasileirao';
  }
  if (txt.includes('copa do brasil') || txt.includes('copa ') || txt.includes('taca ')) {
    return 'copa_brasil';
  }
  return 'estadual';
}

function createPlaqueTexture(
  competition: string,
  clubShortName: string,
  year: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#a87d28');
  grad.addColorStop(0.28, '#f5d27a');
  grad.addColorStop(0.55, '#d8aa47');
  grad.addColorStop(0.82, '#fae29c');
  grad.addColorStop(1, '#8c6318');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle brushed metal micro-lines
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let y = 4; y < 192; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Engraved border frame
  ctx.strokeStyle = '#3f2a06';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 168);
  ctx.strokeStyle = 'rgba(255,244,200,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 152);

  // Corner rivets
  ctx.fillStyle = '#3f2a06';
  const rivets: [number, number][] = [
    [28, 28],
    [484, 28],
    [28, 164],
    [484, 164],
  ];
  rivets.forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Engraved dark lettering
  ctx.fillStyle = '#241704';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cleanComp = competition.replace(/\s+\d{4}$/, '').slice(0, 26).toUpperCase();
  ctx.font = '800 28px "Barlow Condensed", sans-serif';
  ctx.fillText(cleanComp, 256, 62);

  ctx.font = '800 40px "Barlow Condensed", sans-serif';
  ctx.fillText(`${clubShortName.toUpperCase()} · ${year}`, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createHammeredGoldBump(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 137) % size);
    const r = 4 + (i % 7);
    const v = 115 + (i % 30);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

function addCurvedNameplate(
  parent: THREE.Group,
  radius: number,
  height: number,
  yPos: number,
  opts: TrophyBuildOptions
) {
  const plaqueTex = createPlaqueTexture(
    opts.shortCompetition || opts.competitionName,
    opts.clubShortName,
    opts.year,
    opts.maxAnisotropy ?? 4
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    metalness: 0.84,
    roughness: 0.24,
  });
  const arcLen = Math.PI * 0.44;
  const plaqueGeo = new THREE.CylinderGeometry(
    radius + 0.008,
    radius + 0.011,
    height,
    24,
    1,
    true,
    -arcLen / 2,
    arcLen
  );
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.y = yPos;
  parent.add(plaque);
}

function createStarMesh(outerR: number, innerR: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

export function buildTrophyMesh(opts: TrophyBuildOptions): {
  group: THREE.Group;
  style: TrophyStyle;
} {
  const style = resolveTrophyStyle(opts.competitionName, opts.shortCompetition, opts.tier);
  const group = new THREE.Group();
  const maxAniso = opts.maxAnisotropy ?? 4;
  const bumpTex = createHammeredGoldBump();

  // Shared museum-grade PBR materials
  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f2c14e'),
    metalness: 0.94,
    roughness: 0.17,
    bumpMap: bumpTex,
    bumpScale: 0.004,
  });

  const brightGoldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffd86b'),
    metalness: 0.96,
    roughness: 0.12,
  });

  const silverMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e6ebf2'),
    metalness: 0.95,
    roughness: 0.14,
  });

  const brushedSilverMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cbd5e1'),
    metalness: 0.9,
    roughness: 0.24,
  });

  const darkMarbleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#13181e'),
    metalness: 0.15,
    roughness: 0.28,
  });

  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b1c12'),
    metalness: 0.08,
    roughness: 0.36,
  });

  const malachiteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c5e3a'),
    metalness: 0.18,
    roughness: 0.22,
  });

  const innerDarkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0b0f14'),
    metalness: 0.35,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });

  const accentColor = new THREE.Color(opts.accentColor || '#10b981');
  const accentEnamelMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.55,
    roughness: 0.25,
  });

  if (style === 'world_cup') {
    // FIFA World Cup / Intercontinental Gold Globe Chalice
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.11, 36), darkMarbleMat);
    tier1.position.y = 0.055;
    tier1.castShadow = true;

    const malachite1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.075, 36), malachiteMat);
    malachite1.position.y = 0.145;

    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.16, 36), darkMarbleMat);
    tier2.position.y = 0.26;
    tier2.castShadow = true;

    const malachite2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.06, 36), malachiteMat);
    malachite2.position.y = 0.37;

    const goldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 36), brightGoldMat);
    goldCollar.position.y = 0.425;

    group.add(tier1, malachite1, tier2, malachite2, goldCollar);
    addCurvedNameplate(group, 0.388, 0.12, 0.26, opts);

    // Fluted sculptural waist rising from base
    const waistPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.16, 0.32),
      new THREE.Vector2(0.14, 0.58),
      new THREE.Vector2(0.22, 0.88),
      new THREE.Vector2(0.30, 1.08),
      new THREE.Vector2(0.24, 1.15),
    ];
    const waistGeo = new THREE.LatheGeometry(waistPts, 32);
    const waist = new THREE.Mesh(waistGeo, goldMat);
    waist.position.y = 0.44;
    waist.castShadow = true;
    group.add(waist);

    // Dual twisting sculptural support arms embracing the globe
    for (const side of [-1, 1]) {
      const curvePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const ang = t * Math.PI * 0.95 + (side === 1 ? 0 : Math.PI);
        const rad = 0.17 + Math.sin(t * Math.PI) * 0.15;
        curvePts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.5 + t * 0.96, Math.sin(ang) * rad));
      }
      const armCurve = new THREE.CatmullRomCurve3(curvePts);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 28, 0.048, 12, false), brightGoldMat);
      arm.castShadow = true;
      group.add(arm);
    }

    // Terrestrial Golden Globe
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 36, 28), brightGoldMat);
    globe.position.y = 1.72;
    globe.castShadow = true;
    group.add(globe);

    // Subtle engraved meridian & equator relief rings
    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.352, 0.014, 10, 48), goldMat);
    eqRing.position.y = 1.72;
    eqRing.rotation.x = Math.PI / 2 - 0.18;
    const merRing = new THREE.Mesh(new THREE.TorusGeometry(0.352, 0.012, 10, 48), goldMat);
    merRing.position.y = 1.72;
    merRing.rotation.y = 0.6;
    group.add(eqRing, merRing);
  } else if (style === 'libertadores') {
    // Monumental Multi-Tiered Mahogany Plaque Drum + Silver Chalice + Victory Finial
    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.09, 36), mahoganyMat);
    baseFoot.position.y = 0.045;
    baseFoot.castShadow = true;

    const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.34, 36), mahoganyMat);
    drum1.position.y = 0.26;
    drum1.castShadow = true;

    const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.40, 0.30, 36), mahoganyMat);
    drum2.position.y = 0.58;
    drum2.castShadow = true;

    const goldDivider1 = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.014, 10, 40), brightGoldMat);
    goldDivider1.rotation.x = Math.PI / 2;
    goldDivider1.position.y = 0.43;

    const goldDivider2 = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.016, 10, 40), brightGoldMat);
    goldDivider2.rotation.x = Math.PI / 2;
    goldDivider2.position.y = 0.74;

    group.add(baseFoot, drum1, drum2, goldDivider1, goldDivider2);

    // Champion silver plaques arrayed around the mahogany drum
    const plaquePlateGeo = new THREE.BoxGeometry(0.085, 0.065, 0.015);
    for (let row = 0; row < 2; row++) {
      const r = row === 0 ? 0.436 : 0.386;
      const py = row === 0 ? 0.27 : 0.58;
      const count = 12;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        if (Math.abs(ang) < 0.45 && row === 0) continue; // Keep front clear for main nameplate
        const p = new THREE.Mesh(plaquePlateGeo, i % 3 === 0 ? brightGoldMat : silverMat);
        p.position.set(Math.sin(ang) * r, py, Math.cos(ang) * r);
        p.rotation.y = ang;
        group.add(p);
      }
    }
    addCurvedNameplate(group, 0.438, 0.14, 0.26, opts);

    // Fluted Silver Pedestal Neck + Ornate Bowl
    const cupPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.20, 0.12),
      new THREE.Vector2(0.11, 0.26),
      new THREE.Vector2(0.16, 0.44),
      new THREE.Vector2(0.38, 0.74),
      new THREE.Vector2(0.41, 0.90),
      new THREE.Vector2(0.35, 0.94),
      new THREE.Vector2(0.29, 0.92),
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 36), silverMat);
    cup.position.y = 0.75;
    cup.castShadow = true;
    group.add(cup);

    // Twin side arched handles
    for (const side of [-1, 1]) {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.22, 1.06, 0),
        new THREE.Vector3(side * 0.52, 1.15, 0),
        new THREE.Vector3(side * 0.55, 1.48, 0),
        new THREE.Vector3(side * 0.36, 1.58, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.028, 10, false), silverMat);
      handle.castShadow = true;
      group.add(handle);
    }

    // Domed lid + Golden Sphere + Victory Finial
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.30, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), brushedSilverMat);
    lid.position.y = 1.56;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 22), silverMat);
    sphere.position.y = 1.94;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.014, 10, 32), brightGoldMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.94;

    const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.14, 12), brightGoldMat);
    finialStem.position.y = 2.15;
    const finialTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 1), brightGoldMat);
    finialTop.position.y = 2.25;
    group.add(lid, sphere, belt, finialStem, finialTop);
  } else if (style === 'champions') {
    // Classic European "Big-Eared" Silver Amphora
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.14, 36), darkMarbleMat);
    base1.position.y = 0.07;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.18, 36), darkMarbleMat);
    base2.position.y = 0.23;
    base2.castShadow = true;
    const silverRing = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.04, 36), silverMat);
    silverRing.position.y = 0.34;
    group.add(base1, base2, silverRing);
    addCurvedNameplate(group, 0.386, 0.12, 0.22, opts);

    const amphoraPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.15, 0.12),
      new THREE.Vector2(0.095, 0.32),
      new THREE.Vector2(0.15, 0.50),
      new THREE.Vector2(0.34, 0.92),
      new THREE.Vector2(0.38, 1.32),
      new THREE.Vector2(0.35, 1.56),
      new THREE.Vector2(0.41, 1.64),
      new THREE.Vector2(0.35, 1.66),
    ];
    const amphora = new THREE.Mesh(new THREE.LatheGeometry(amphoraPts, 40), silverMat);
    amphora.position.y = 0.35;
    amphora.castShadow = true;

    const rimInner = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.22, 0.4, 32, 1, true), innerDarkMat);
    rimInner.position.y = 1.78;
    const rimCap = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), innerDarkMat);
    rimCap.rotation.x = -Math.PI / 2;
    rimCap.position.y = 1.58;
    group.add(amphora, rimInner, rimCap);

    // Sweeping Big-Ear Handles
    for (const side of [-1, 1]) {
      const earCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.20, 0.94, 0),
        new THREE.Vector3(side * 0.56, 1.06, 0),
        new THREE.Vector3(side * 0.68, 1.55, 0),
        new THREE.Vector3(side * 0.55, 1.98, 0),
        new THREE.Vector3(side * 0.37, 1.90, 0),
      ]);
      const ear = new THREE.Mesh(new THREE.TubeGeometry(earCurve, 32, 0.042, 12, false), silverMat);
      ear.castShadow = true;
      group.add(ear);
    }

    // Subtle accent band around waist
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.015, 10, 40), accentEnamelMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.64;
    group.add(band);
  } else if (style === 'brasileirao') {
    // Modern Spiral Golden Column Cup + Orbital Ring & Emerald-Gold Globe
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.14, 36), darkMarbleMat);
    base1.position.y = 0.07;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.20, 36), darkMarbleMat);
    base2.position.y = 0.24;
    base2.castShadow = true;
    const goldBaseRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.045, 36), brightGoldMat);
    goldBaseRim.position.y = 0.36;
    group.add(base1, base2, goldBaseRim);
    addCurvedNameplate(group, 0.402, 0.13, 0.24, opts);

    const colPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.18, 0.14),
      new THREE.Vector2(0.13, 0.48),
      new THREE.Vector2(0.20, 0.85),
      new THREE.Vector2(0.31, 1.15),
      new THREE.Vector2(0.24, 1.22),
    ];
    const column = new THREE.Mesh(new THREE.LatheGeometry(colPts, 32), goldMat);
    column.position.y = 0.38;
    column.castShadow = true;
    group.add(column);

    // Spiraling golden ribbon around column
    const spiralPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const ang = t * Math.PI * 3.5;
      const r = 0.16 + t * 0.15;
      spiralPts.push(new THREE.Vector3(Math.cos(ang) * r, 0.46 + t * 1.05, Math.sin(ang) * r));
    }
    const spiral = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPts), 48, 0.025, 10, false),
      brightGoldMat
    );
    spiral.castShadow = true;
    group.add(spiral);

    // Crowning Golden Sphere & Angled Halo Ring
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), brightGoldMat);
    orb.position.y = 1.78;
    orb.castShadow = true;

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.026, 12, 48), brightGoldMat);
    halo.position.y = 1.78;
    halo.rotation.set(0.45, 0.2, 0.38);

    const gemRing = new THREE.Mesh(new THREE.TorusGeometry(0.254, 0.015, 10, 36), malachiteMat);
    gemRing.position.y = 1.78;
    gemRing.rotation.x = Math.PI / 2 - 0.25;
    group.add(orb, halo, gemRing);
  } else if (style === 'copa_brasil') {
    // Two-handled Gleaming Chrome & Gold Cup
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.49, 0.14, 36), darkMarbleMat);
    base1.position.y = 0.07;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.20, 36), darkMarbleMat);
    base2.position.y = 0.24;
    base2.castShadow = true;
    const accentBand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.045, 36), accentEnamelMat);
    accentBand.position.y = 0.36;
    group.add(base1, base2, accentBand);
    addCurvedNameplate(group, 0.386, 0.13, 0.24, opts);

    const cupPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.14, 0.16),
      new THREE.Vector2(0.10, 0.42),
      new THREE.Vector2(0.22, 0.72),
      new THREE.Vector2(0.42, 1.24),
      new THREE.Vector2(0.45, 1.46),
      new THREE.Vector2(0.39, 1.48),
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 36), silverMat);
    cup.position.y = 0.38;
    cup.castShadow = true;

    const rimGold = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.026, 12, 44), brightGoldMat);
    rimGold.rotation.x = Math.PI / 2;
    rimGold.position.y = 1.84;

    const bowlDark = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.38, 28, 1, true), innerDarkMat);
    bowlDark.position.y = 1.66;
    group.add(cup, rimGold, bowlDark);

    for (const side of [-1, 1]) {
      const wing = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.16, 0.92, 0),
        new THREE.Vector3(side * 0.58, 1.15, 0),
        new THREE.Vector3(side * 0.62, 1.66, 0),
        new THREE.Vector3(side * 0.44, 1.82, 0),
      ]);
      const hMesh = new THREE.Mesh(new THREE.TubeGeometry(wing, 26, 0.036, 10, false), brightGoldMat);
      hMesh.castShadow = true;
      group.add(hMesh);
    }
  } else {
    // Classic Federation Gilded Urn & Victory Star Finial (Estaduais / Regionais)
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.49, 0.13, 32), mahoganyMat);
    base1.position.y = 0.065;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.41, 0.19, 32), mahoganyMat);
    base2.position.y = 0.22;
    base2.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.045, 32), accentEnamelMat);
    collar.position.y = 0.34;
    group.add(base1, base2, collar);
    addCurvedNameplate(group, 0.391, 0.12, 0.22, opts);

    const urnPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.14, 0.14),
      new THREE.Vector2(0.095, 0.36),
      new THREE.Vector2(0.19, 0.56),
      new THREE.Vector2(0.36, 0.94),
      new THREE.Vector2(0.34, 1.24),
      new THREE.Vector2(0.39, 1.32),
      new THREE.Vector2(0.28, 1.36),
    ];
    const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 36), goldMat);
    urn.position.y = 0.36;
    urn.castShadow = true;
    group.add(urn);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      brightGoldMat
    );
    lid.position.y = 1.62;
    const star = createStarMesh(0.16, 0.07, 0.045, brightGoldMat);
    star.position.y = 1.98;
    group.add(lid, star);

    for (const side of [-1, 1]) {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.20, 0.94, 0),
        new THREE.Vector3(side * 0.50, 1.05, 0),
        new THREE.Vector3(side * 0.52, 1.44, 0),
        new THREE.Vector3(side * 0.34, 1.56, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.03, 10, false), brightGoldMat);
      handle.castShadow = true;
      group.add(handle);
    }
  }

  return { group, style };
}

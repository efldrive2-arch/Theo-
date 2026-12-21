import * as THREE from 'three';
import {
  FaceArchetypeProfile,
  resolveLicensedKitMetadata,
  resolvePlayerAppearanceHint,
  resolvePlayerFaceProfile,
  resolvePlayerPhysicalHint,
} from '../data/licensedKitCatalog';
import {
  Club,
  ClubColors,
  CoachSidelineStyle,
  CustomCoachProfile,
  FcCelebrationStyle,
  KitChoice,
  RunningStyleId,
  ShootingStyleId,
  SquadPlayer,
} from '../types/football';
import {
  createJerseyTexture,
  createPlayerFaceTexture,
  createShortsTexture,
  createSleeveTexture,
  createSocksTexture,
  createTracksuitJacketTexture,
  getSharedFabricPbrMaps,
  getSharedSkinBumpMap,
} from './proceduralTextures';

export interface PlayerClothUniforms {
  uClothTime: { value: number };
  uClothSpeed: { value: number };
  uClothImpact: { value: number };
  uClothImpactDir: { value: number };
  uClothSweat: { value: number };
}

export interface LicensedKitBuildContext {
  club?: Partial<Club> | null;
  sponsorOverride?: string;
  kitChoice?: KitChoice;
  outfitMode?: 'match' | 'tracksuit';
}

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  pelvisGroup?: THREE.Group;
  torsoGroup: THREE.Group;
  torso: THREE.Mesh;
  neckGroup?: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist?: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist?: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle?: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle?: THREE.Group;
  contactShadow: THREE.Mesh;
  clothUniforms?: PlayerClothUniforms;
}

type ClothZone = 'torso' | 'sleeve' | 'shorts' | 'sock';

function applyDynamicClothPhysics(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: PlayerClothUniforms,
  zone: ClothZone
) {
  mat.customProgramCacheKey = () => `cloth_phys_${zone}_v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = uniforms.uClothTime;
    shader.uniforms.uClothSpeed = uniforms.uClothSpeed;
    shader.uniforms.uClothImpact = uniforms.uClothImpact;
    shader.uniforms.uClothImpactDir = uniforms.uClothImpactDir;
    shader.uniforms.uClothSweat = uniforms.uClothSweat;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uClothTime;
uniform float uClothSpeed;
uniform float uClothImpact;
uniform float uClothImpactDir;
varying float vClothFold;
varying float vSweatMask;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vClothFold = 0.0;
vSweatMask = 0.0;
${
  zone === 'torso'
    ? `
// Torso cylinder (rotY = -PI/2): local +X = front chest (+Z), local -X = upper back (-Z)
float hemMask = clamp((0.08 - position.y) / 0.36, 0.0, 1.0);
float chestBackMask = smoothstep(-0.02, 0.24, abs(position.x));
float backBillowMask = smoothstep(0.02, -0.22, position.x);
float runAmp = clamp(uClothSpeed, 0.0, 1.25);

// High-frequency aerodynamic flutter traveling front-to-back along lower hem & back
float aeroWave = sin(uClothTime * (9.5 + runAmp * 6.5) + position.y * 19.0 + position.x * 16.0);
float subWave = cos(uClothTime * 13.0 - position.z * 21.0 + position.y * 12.0) * 0.45;
float runRipple = (aeroWave + subWave) * (0.0035 + runAmp * 0.0145) * (0.32 + hemMask * 0.85);

// Physical body-duel / shoulder-bump diagonal tension creases
float duelDiag = sin(position.y * 30.0 + position.z * uClothImpactDir * 24.0 + uClothTime * 16.0);
float shoulderSide = smoothstep(-0.08, 0.22, position.z * uClothImpactDir);
float duelRipple = duelDiag * uClothImpact * 0.017 * (0.45 + shoulderSide * 0.75);

vec3 radialDir = normalize(vec3(position.x, 0.0, position.z) + vec3(0.0001));
float disp = runRipple + duelRipple;
transformed += radialDir * disp;
// Back hem lifts backward slightly when sprinting
transformed.x -= backBillowMask * hemMask * runAmp * 0.014;
vClothFold = clamp(abs(aeroWave) * runAmp * 0.55 + abs(duelDiag) * uClothImpact * 0.9, 0.0, 1.0);
vSweatMask = clamp(smoothstep(-0.18, 0.22, position.y) * (0.45 + chestBackMask * 0.55), 0.0, 1.0);
`
    : zone === 'sleeve'
    ? `
// Loose sleeve cuff flutter during sprinting & arm swing
float cuffMask = clamp((-0.02 - position.y) / 0.14, 0.0, 1.0);
float slWave = sin(uClothTime * 12.5 + position.y * 28.0 + position.x * 14.0);
float slDisp = slWave * cuffMask * (0.002 + uClothSpeed * 0.009 + uClothImpact * 0.01);
vec3 sRad = normalize(vec3(position.x, 0.0, position.z) + vec3(0.0001));
transformed += sRad * slDisp;
vClothFold = clamp(abs(slWave) * (uClothSpeed * 0.45 + uClothImpact * 0.65) * cuffMask, 0.0, 1.0);
`
    : zone === 'shorts'
    ? `
// Shorts lower hem airflow during explosive strides
float thighHem = clamp((-0.04 - position.y) / 0.16, 0.0, 1.0);
float shWave = sin(uClothTime * 11.0 + position.y * 24.0 + position.z * 14.0);
float shDisp = shWave * thighHem * (0.002 + uClothSpeed * 0.011 + uClothImpact * 0.01);
vec3 shRad = normalize(vec3(position.x, 0.0, position.z) + vec3(0.0001));
transformed += shRad * shDisp;
vClothFold = clamp(abs(shWave) * (uClothSpeed * 0.5 + uClothImpact * 0.7) * thighHem, 0.0, 1.0);
`
    : `
// Socks (meiões): dynamic knit compression folds along calf & cuff during sprints and tackles
float cuffFold = sin(position.y * 42.0 + uClothTime * 10.5) * 0.5 + cos(position.y * 26.0 - uClothTime * 7.5) * 0.5;
float calfMask = smoothstep(-0.12, 0.12, position.y);
float sockDisp = cuffFold * calfMask * (0.0015 + uClothSpeed * 0.0045 + uClothImpact * 0.0095);
vec3 kRad = normalize(vec3(position.x, 0.0, position.z) + vec3(0.0001));
transformed += kRad * sockDisp;
vClothFold = clamp(abs(cuffFold) * (uClothSpeed * 0.45 + uClothImpact * 0.95), 0.0, 1.0);
`
}`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uClothSweat;
varying float vClothFold;
varying float vSweatMask;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Crease depth shading in cloth ripples + realistic perspiration darkening
diffuseColor.rgb *= (1.0 - vClothFold * 0.22);
diffuseColor.rgb *= (1.0 - uClothSweat * vSweatMask * 0.19);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
// Damp sweat lowers textile roughness subtly so stadium floodlights catch chest sheen
roughnessFactor = clamp(roughnessFactor - uClothSweat * vSweatMask * 0.24, 0.28, 0.98);`
      );
  };
}

function createSculptedHeadGeometry(profile: FaceArchetypeProfile): THREE.BufferGeometry {
  // FIFA 1:7.4 athletic head-to-body ratio (~0.244m total head height on 1.80m athlete)
  const r = 0.112;
  const geo = new THREE.SphereGeometry(r, 28, 22);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / r;
    const ny = y / r;
    const nz = z / r;

    // Realistic cranium proportion
    x *= 0.9;
    y *= 1.09;

    // Jaw taper & jawline contour below mouth
    if (ny < -0.1) {
      const jawFactor = THREE.MathUtils.clamp((-0.1 - ny) / 0.85, 0, 1);
      const widthScale = THREE.MathUtils.lerp(1.0, 0.72 * profile.jawWidth, jawFactor);
      x *= widthScale;
      if (nz > 0.25 && ny < -0.35 && ny > -0.88) {
        const chinSpot = (1 - Math.min(1, Math.abs(nx) / 0.48)) * (1 - Math.abs(ny + 0.62) / 0.34);
        if (chinSpot > 0) z += chinSpot * 0.0105;
      }
    }

    // Cheekbone lift
    if (nz > 0.35 && ny > -0.22 && ny < 0.12 && Math.abs(nx) > 0.28 && Math.abs(nx) < 0.76) {
      const cheek = (1 - Math.abs(ny + 0.05) / 0.2) * (1 - Math.abs(Math.abs(nx) - 0.5) / 0.3);
      if (cheek > 0) {
        z += cheek * 0.0065 * profile.cheekboneProminence;
        x += Math.sign(nx) * cheek * 0.004 * profile.cheekboneProminence;
      }
    }

    // Supraorbital brow ridge
    if (nz > 0.45 && ny > 0.2 && ny < 0.45 && Math.abs(nx) < 0.56) {
      const brow = (1 - Math.abs(ny - 0.32) / 0.16) * (1 - Math.abs(nx) / 0.6);
      if (brow > 0) z += brow * 0.007 * profile.browDepth;
    }

    // Eye socket subtle recess
    if (nz > 0.58 && ny > 0.04 && ny < 0.24 && Math.abs(nx) > 0.14 && Math.abs(nx) < 0.52) {
      const sock = (1 - Math.abs(ny - 0.14) / 0.12) * (1 - Math.abs(Math.abs(nx) - 0.32) / 0.22);
      if (sock > 0) z -= sock * 0.0085;
    }

    // Sculpted Nose Bridge & Tip
    const noseSpanX = 0.17 * profile.noseBridgeWidth;
    if (nz > 0.65 && Math.abs(nx) < noseSpanX && ny > -0.28 * profile.noseLength && ny < 0.22) {
      const xFalloff = 1 - Math.abs(nx) / noseSpanX;
      const tipY = -0.13 * profile.noseLength;
      const yDist = ny > tipY ? (ny - tipY) / (0.22 - tipY) : (tipY - ny) / 0.18;
      const yFalloff = Math.max(0, 1 - yDist);
      z += xFalloff * yFalloff * 0.02;
    }

    // Lips / Mouth contour
    if (nz > 0.68 && Math.abs(nx) < 0.26 && ny > -0.48 && ny < -0.25) {
      const xFall = 1 - Math.abs(nx) / 0.28;
      const yFall = 1 - Math.abs(ny + 0.36) / 0.14;
      if (xFall > 0 && yFall > 0) {
        z += xFall * yFall * 0.006 * profile.lipFullness;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createAthleticTorsoGeometry(
  shoulderMult: number,
  waistMult: number,
  chestDepthMult = 1.0,
  pectoralLift = 1.0
): THREE.BufferGeometry {
  // CylinderGeometry (28 radial x 16 height): after rotY = -PI/2, local +X = front chest, -X = back, +-Z = shoulders
  const height = 0.59;
  const geo = new THREE.CylinderGeometry(1, 1, height, 28, 16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const t = THREE.MathUtils.clamp((py + height * 0.5) / height, 0, 1);

    const len = Math.hypot(px, pz);
    if (len < 1e-4) continue;
    const dirX = px / len; // +1 front chest, -1 spine/back
    const dirZ = pz / len; // +-1 left/right lateral

    // Lateral shoulder/waist profile (V-taper into trapezius/collar)
    let rZ: number;
    if (t < 0.32) {
      const k = t / 0.32;
      rZ = THREE.MathUtils.lerp(0.170 * waistMult, 0.166 * waistMult, k);
    } else if (t < 0.84) {
      const k = (t - 0.32) / 0.52;
      const smooth = k * k * (3 - 2 * k);
      rZ = THREE.MathUtils.lerp(0.166 * waistMult, 0.244 * shoulderMult, smooth);
    } else {
      const k = (t - 0.84) / 0.16;
      rZ = THREE.MathUtils.lerp(0.244 * shoulderMult, 0.134 * shoulderMult, k * k);
    }

    // Anterior-posterior chest/ribcage depth
    let rX =
      THREE.MathUtils.lerp(
        0.116 * waistMult,
        0.144 * shoulderMult,
        Math.sin(Math.min(1, t / 0.86) * Math.PI * 0.5)
      ) * chestDepthMult;
    if (t > 0.86) {
      const k = (t - 0.86) / 0.14;
      rX = THREE.MathUtils.lerp(rX, 0.09, k);
    }

    // Sculpted pectorals (+X upper-mid), lats flare, and subtle lumbar/spine definition (-X)
    let outX = dirX * rX;
    if (dirX > 0.15 && t > 0.50 && t < 0.86) {
      const pecY = Math.sin(((t - 0.50) / 0.36) * Math.PI);
      const pecCenter = Math.max(0, 1 - Math.abs(Math.abs(dirZ) - 0.42) / 0.52);
      outX += dirX * pecY * pecCenter * 0.025 * shoulderMult * pectoralLift;
    } else if (dirX < -0.35 && Math.abs(dirZ) < 0.25 && t > 0.22 && t < 0.78) {
      const spineDip = Math.sin(((t - 0.22) / 0.56) * Math.PI) * (1 - Math.abs(dirZ) / 0.25);
      outX += 0.009 * spineDip * pectoralLift;
    }

    const outZ = dirZ * rZ;
    pos.setXYZ(i, outX, py, outZ);
  }

  geo.computeVertexNormals();
  return geo;
}

function createMuscularLathe(points: [number, number][], radialSegments = 16): THREE.BufferGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function createAerodynamicBootGeometry(): THREE.BufferGeometry {
  // Side profile in X (length: heel -0.082 to toe +0.138) and Y (height 0..0.068), extruded laterally across width
  const shape = new THREE.Shape();
  shape.moveTo(-0.082, 0.004);
  shape.lineTo(0.125, 0.004);
  shape.quadraticCurveTo(0.146, 0.012, 0.132, 0.032); // sculpted toe box
  shape.quadraticCurveTo(0.055, 0.048, -0.018, 0.068); // instep vamp -> collar
  shape.lineTo(-0.068, 0.064); // ankle collar
  shape.quadraticCurveTo(-0.088, 0.036, -0.082, 0.004); // heel counter

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.011,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Extrusion runs along Z -> rotate so profile X becomes +Z (forward toe), extrusion Z becomes X (foot width)
  geo.translate(0, -0.034, -0.036);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

interface SharedHandGeometries {
  wristGeo: THREE.BufferGeometry;
  palmGeo: THREE.BufferGeometry;
  gkBackhandGeo: THREE.BufferGeometry;
  gkStrapGeo: THREE.BufferGeometry;
  thenarGeo: THREE.BufferGeometry;
  knuckleGeo: THREE.BufferGeometry;
  fingerProxGeos: THREE.BufferGeometry[];
  fingerDistGeos: THREE.BufferGeometry[];
  thumbProxGeo: THREE.BufferGeometry;
  thumbDistGeo: THREE.BufferGeometry;
}

let cachedHandGeos: SharedHandGeometries | null = null;

function getSharedHandGeometries(): SharedHandGeometries {
  if (cachedHandGeos) return cachedHandGeos;

  // Palm silhouette in 2D: X = anterior(+)/posterior(-), Y = wrist(0) down to knuckle arch(-0.056)
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.019, 0.0);
  palmShape.lineTo(0.020, 0.0);
  palmShape.quadraticCurveTo(0.028, -0.018, 0.027, -0.052);
  palmShape.quadraticCurveTo(0.008, -0.060, -0.010, -0.057);
  palmShape.quadraticCurveTo(-0.026, -0.052, -0.025, -0.020);
  palmShape.closePath();

  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.013,
    bevelEnabled: true,
    bevelThickness: 0.0052,
    bevelSize: 0.0042,
    bevelSegments: 3,
    curveSegments: 8,
  });
  palmGeo.translate(0, 0, -0.0065);
  // Rotate so 2D X (+anterior) maps to +Z and extrusion depth Z maps to X (palm-to-dorsum thickness)
  palmGeo.rotateY(-Math.PI / 2);
  palmGeo.computeVertexNormals();

  // Padded Goalkeeper dorsal armored shell (high-contrast backhand plate)
  const gkBackhandShape = new THREE.Shape();
  gkBackhandShape.moveTo(-0.020, -0.004);
  gkBackhandShape.lineTo(0.021, -0.004);
  gkBackhandShape.quadraticCurveTo(0.028, -0.025, 0.027, -0.053);
  gkBackhandShape.quadraticCurveTo(0.006, -0.058, -0.014, -0.054);
  gkBackhandShape.quadraticCurveTo(-0.027, -0.044, -0.025, -0.018);
  gkBackhandShape.closePath();
  const gkBackhandGeo = new THREE.ExtrudeGeometry(gkBackhandShape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 6,
  });
  gkBackhandGeo.translate(0, 0, -0.0035);
  gkBackhandGeo.rotateY(-Math.PI / 2);
  gkBackhandGeo.computeVertexNormals();

  const wristGeo = new THREE.CylinderGeometry(0.028, 0.025, 0.024, 12);
  wristGeo.scale(0.66, 1, 1.02);
  wristGeo.computeVertexNormals();

  const gkStrapGeo = new THREE.CylinderGeometry(0.032, 0.031, 0.026, 12);
  gkStrapGeo.scale(0.72, 1, 1.08);
  gkStrapGeo.computeVertexNormals();

  const thenarGeo = new THREE.SphereGeometry(0.0125, 10, 8);
  thenarGeo.scale(0.78, 1.35, 0.92);

  const knuckleGeo = new THREE.SphereGeometry(0.0085, 8, 6);

  // Index, middle, ring, pinky graduated realistic lengths & radii
  const fingerSpecs: [number, number][] = [
    [0.0072, 0.043],
    [0.0075, 0.048],
    [0.0070, 0.044],
    [0.0058, 0.034],
  ];
  const fingerProxGeos = fingerSpecs.map(([r, len]) => {
    const g = new THREE.CapsuleGeometry(r, len * 0.44, 4, 8);
    g.translate(0, -(len * 0.28), 0);
    return g;
  });
  const fingerDistGeos = fingerSpecs.map(([r, len]) => {
    const g = new THREE.CapsuleGeometry(r * 0.86, len * 0.36, 4, 8);
    g.translate(0, -(len * 0.22), 0);
    return g;
  });

  const thumbProxGeo = new THREE.CapsuleGeometry(0.0086, 0.017, 4, 8);
  thumbProxGeo.translate(0, -0.011, 0);
  const thumbDistGeo = new THREE.CapsuleGeometry(0.0072, 0.013, 4, 8);
  thumbDistGeo.translate(0, -0.009, 0);

  cachedHandGeos = {
    wristGeo,
    palmGeo,
    gkBackhandGeo,
    gkStrapGeo,
    thenarGeo,
    knuckleGeo,
    fingerProxGeos,
    fingerDistGeos,
    thumbProxGeo,
    thumbDistGeo,
  };
  return cachedHandGeos;
}

function buildSculptedHandGroup(opts: {
  side: -1 | 1;
  isGk: boolean;
  limbMult: number;
  skinMat: THREE.Material;
  gkLatexMat?: THREE.Material | null;
  gkBackhandMat?: THREE.Material | null;
  gkStrapMat?: THREE.Material | null;
  enableShadows: boolean;
}): THREE.Group {
  const { side, isGk, limbMult, skinMat, gkLatexMat, gkBackhandMat, gkStrapMat, enableShadows } = opts;
  const geos = getSharedHandGeometries();
  const handGroup = new THREE.Group();
  const mainMat = isGk && gkLatexMat ? gkLatexMat : skinMat;

  // Base uniform scale (GK gloves naturally bulkier across width & palm cushion)
  if (isGk) {
    handGroup.scale.set(1.24 * limbMult, 1.14 * limbMult, 1.18 * limbMult);
  } else {
    handGroup.scale.setScalar(limbMult);
  }

  // 1. Tapered Wrist Blend / GK Elastic Velcro Cuff
  const wrist = new THREE.Mesh(geos.wristGeo, isGk && gkStrapMat ? gkStrapMat : skinMat);
  wrist.position.set(0, 0.004, 0);
  handGroup.add(wrist);

  if (isGk && gkStrapMat) {
    const strap = new THREE.Mesh(geos.gkStrapGeo, gkStrapMat);
    strap.position.set(0, -0.003, 0);
    handGroup.add(strap);
  }

  // 2. Sculpted Contoured Palm & Metacarpal Arch
  const palm = new THREE.Mesh(geos.palmGeo, mainMat);
  palm.castShadow = enableShadows;
  handGroup.add(palm);

  // 3. Padded Backhand Armor (GK) or Thenar Muscular Pad (Outfield)
  if (isGk && gkBackhandMat) {
    const backhand = new THREE.Mesh(geos.gkBackhandGeo, gkBackhandMat);
    backhand.position.set(side * 0.0085, 0, 0);
    backhand.castShadow = enableShadows;
    handGroup.add(backhand);
  }
  const thenar = new THREE.Mesh(geos.thenarGeo, mainMat);
  thenar.position.set(-side * 0.006, -0.022, 0.017);
  handGroup.add(thenar);

  // 4. Opposable Articulated Thumb (proximal + distal phalanx angled anteriorly & medially)
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-side * 0.0065, -0.018, 0.023);
  thumbGroup.rotation.set(-0.56, 0, -side * 0.36);

  const thumbProx = new THREE.Mesh(geos.thumbProxGeo, mainMat);
  thumbProx.castShadow = enableShadows;
  thumbGroup.add(thumbProx);

  const thumbDistGroup = new THREE.Group();
  thumbDistGroup.position.set(0, -0.020, 0);
  thumbDistGroup.rotation.set(0.18, 0, -side * 0.24);
  const thumbDist = new THREE.Mesh(geos.thumbDistGeo, mainMat);
  thumbDistGroup.add(thumbDist);
  thumbGroup.add(thumbDistGroup);
  handGroup.add(thumbGroup);

  // 5. Four Individual Graduated Curved Fingers (Index -> Middle -> Ring -> Pinky)
  const fingerLayout: { z: number; y: number; curlZ: number; splayX: number }[] = [
    { z: 0.020, y: -0.052, curlZ: 0.18, splayX: -0.06 },
    { z: 0.006, y: -0.054, curlZ: 0.22, splayX: 0.0 },
    { z: -0.008, y: -0.052, curlZ: 0.26, splayX: 0.05 },
    { z: -0.021, y: -0.048, curlZ: 0.30, splayX: 0.11 },
  ];

  fingerLayout.forEach((cfg, idx) => {
    const fingerRoot = new THREE.Group();
    fingerRoot.position.set(0, cfg.y, cfg.z);
    fingerRoot.rotation.set(cfg.splayX, 0, -side * cfg.curlZ);

    const knuckle = new THREE.Mesh(geos.knuckleGeo, isGk && gkBackhandMat ? gkBackhandMat : mainMat);
    knuckle.position.set(side * 0.003, 0.002, 0);
    fingerRoot.add(knuckle);

    const prox = new THREE.Mesh(geos.fingerProxGeos[idx], mainMat);
    prox.castShadow = enableShadows;
    fingerRoot.add(prox);

    const distPivot = new THREE.Group();
    const proxStep = [0.025, 0.028, 0.025, 0.020][idx];
    distPivot.position.set(0, -proxStep, 0);
    distPivot.rotation.z = -side * (cfg.curlZ * 1.15);

    const dist = new THREE.Mesh(geos.fingerDistGeos[idx], mainMat);
    dist.castShadow = enableShadows;
    distPivot.add(dist);
    fingerRoot.add(distPivot);

    handGroup.add(fingerRoot);
  });

  // Subtle inward natural athletic wrist alignment toward thigh
  handGroup.rotation.z = -side * 0.06;
  return handGroup;
}

function resolveBodyDimensions(
  player: Pick<
    SquadPlayer,
    'name' | 'isCustomPlayer' | 'heightCm' | 'heightScale' | 'buildScale' | 'weightKg' | 'bodyType' | 'muscleTone' | 'physical' | 'position'
  >
) {
  const physHint = resolvePlayerPhysicalHint(player);
  const hScale = player.heightScale ?? physHint.heightScale;
  const bType = player.bodyType ?? physHint.bodyType;
  const weightKg = player.weightKg ?? physHint.weightKg;
  const muscleTone = player.muscleTone ?? physHint.muscleTone;

  // Weight & height-normalized frame mass offset (-0.35 lean .. +0.48 heavy)
  const expectedWeight = 75 * hScale;
  const weightOffset = THREE.MathUtils.clamp((weightKg - expectedWeight) / 26, -0.35, 0.48);
  const muscleFactor = THREE.MathUtils.clamp(
    (muscleTone * 0.7 + (player.physical ?? 74) * 0.3) / 100,
    0.25,
    1.05
  );

  let baseShoulder = 1.03;
  let baseWaist = 0.95;
  let baseLimb = 1.01;
  let basePec = 1.02;

  if (bType === 'esguio') {
    baseShoulder = 0.90;
    baseWaist = 0.84;
    baseLimb = 0.86;
    basePec = 0.72;
  } else if (bType === 'musculoso') {
    baseShoulder = 1.22;
    baseWaist = 0.94;
    baseLimb = 1.17;
    basePec = 1.44;
  } else if (bType === 'forte') {
    baseShoulder = 1.21;
    baseWaist = 1.08;
    baseLimb = 1.16;
    basePec = 1.25;
  } else if (bType === 'robusto') {
    baseShoulder = 1.18;
    baseWaist = 1.20;
    baseLimb = 1.20;
    basePec = 1.20;
  }

  const buildAdj = player.buildScale ? THREE.MathUtils.clamp((player.buildScale - 1.0) * 0.35, -0.06, 0.08) : 0;
  const shoulderMult = THREE.MathUtils.clamp(
    baseShoulder + weightOffset * 0.16 + (muscleFactor - 0.72) * 0.24 + buildAdj,
    0.82,
    1.36
  );
  const waistMult = THREE.MathUtils.clamp(
    baseWaist + weightOffset * 0.28 + (bType === 'musculoso' ? -0.04 : 0.05) * (muscleFactor - 0.7) + buildAdj,
    0.78,
    1.34
  );
  const chestDepthMult = THREE.MathUtils.clamp(
    1.0 +
      weightOffset * 0.16 +
      (muscleFactor - 0.7) * 0.2 +
      (bType === 'musculoso' ? 0.08 : bType === 'robusto' ? 0.09 : 0),
    0.85,
    1.32
  );
  const pectoralLift = THREE.MathUtils.clamp(basePec + (muscleFactor - 0.72) * 0.6, 0.65, 1.72);

  const limbMult = THREE.MathUtils.clamp(
    baseLimb + weightOffset * 0.19 + (muscleFactor - 0.72) * 0.22 + buildAdj,
    0.80,
    1.34
  );
  const armMult = THREE.MathUtils.clamp(
    limbMult + (bType === 'musculoso' ? 0.07 : bType === 'robusto' ? 0.04 : 0) + (muscleFactor - 0.75) * 0.14,
    0.80,
    1.38
  );
  const thighMult = THREE.MathUtils.clamp(
    limbMult + weightOffset * 0.1 + (bType === 'robusto' ? 0.06 : 0) + (muscleFactor - 0.72) * 0.14,
    0.80,
    1.38
  );
  const calfMult = THREE.MathUtils.clamp(
    limbMult + (bType === 'musculoso' ? 0.05 : 0) + (muscleFactor - 0.72) * 0.16,
    0.80,
    1.36
  );
  const neckMult = THREE.MathUtils.clamp(
    0.95 + weightOffset * 0.18 + (bType === 'robusto' ? 0.06 : 0) + (muscleFactor - 0.72) * 0.2,
    0.84,
    1.28
  );

  return {
    hScale,
    bType,
    weightKg,
    muscleFactor,
    shoulderMult,
    chestDepthMult,
    waistMult,
    limbMult,
    armMult,
    thighMult,
    calfMult,
    neckMult,
    pectoralLift,
  };
}

function addHeadFeatures(
  headGroup: THREE.Group,
  params: {
    headSkinMat: THREE.MeshStandardMaterial;
    skinBaseMat: THREE.MeshStandardMaterial;
    hairMat: THREE.MeshStandardMaterial;
    faceProfile: FaceArchetypeProfile;
    hairStyle?: SquadPlayer['hairStyle'];
    beardStyle?: SquadPlayer['beardStyle'];
    glasses?: boolean;
    cap?: boolean;
    capColor?: string;
    enableShadows: boolean;
  }
): THREE.Object3D[] {
  const photoReplacedMeshes: THREE.Object3D[] = [];
  const headGeo = createSculptedHeadGeometry(params.faceProfile);
  const head = new THREE.Mesh(headGeo, params.headSkinMat);
  head.castShadow = params.enableShadows;
  headGroup.add(head);

  // Sculpted 3D Ears with subtle inner helix shadow (scaled to r = 0.112)
  const earGeo = new THREE.SphereGeometry(0.022, 12, 10);
  earGeo.scale(0.42, 1.08, 0.72);
  const earInnerGeo = new THREE.SphereGeometry(0.012, 8, 6);
  earInnerGeo.scale(0.35, 0.85, 0.55);
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: params.skinBaseMat.color.clone().multiplyScalar(0.76),
    roughness: 0.78,
  });
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, params.skinBaseMat);
    ear.position.set(side * 0.102, 0.004, -0.009);
    ear.rotation.y = side * -0.22;
    const earIn = new THREE.Mesh(earInnerGeo, earInnerMat);
    earIn.position.set(side * 0.106, 0.003, -0.006);
    headGroup.add(ear, earIn);
  });

  // Sculpted 3D Nose Bridge, Tip & Nostrils (hidden if real photo portrait replaces facial geometry)
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0095 * params.faceProfile.noseBridgeWidth, 0.028, 6, 10),
    params.skinBaseMat
  );
  noseBridge.position.set(0, 0.002, 0.109);
  noseBridge.rotation.x = -0.24;
  const noseTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.0125 * params.faceProfile.noseBridgeWidth, 12, 10),
    params.skinBaseMat
  );
  noseTip.scale.set(1.12, 0.82, 0.92);
  noseTip.position.set(0, -0.013, 0.116);
  const nostrilMat = new THREE.MeshStandardMaterial({
    color: params.skinBaseMat.color.clone().multiplyScalar(0.42),
    roughness: 0.85,
  });
  const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), nostrilMat);
  nostrilL.position.set(-0.0075 * params.faceProfile.noseBridgeWidth, -0.0185, 0.112);
  const nostrilR = nostrilL.clone();
  nostrilR.position.x = -nostrilL.position.x;
  headGroup.add(noseBridge, noseTip, nostrilL, nostrilR);
  photoReplacedMeshes.push(noseBridge, noseTip, nostrilL, nostrilR);

  // Subtle realistic sculpted lips hint
  const lipColor = params.skinBaseMat.color.clone().lerp(new THREE.Color('#8c4a4a'), 0.42);
  const lipMat = new THREE.MeshStandardMaterial({
    color: lipColor,
    roughness: 0.48,
    metalness: 0.02,
  });
  const mouthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, -0.044, 0.098),
    new THREE.Vector3(-0.008, -0.0465, 0.104),
    new THREE.Vector3(0.008, -0.0465, 0.104),
    new THREE.Vector3(0.022, -0.044, 0.098),
  ]);
  const lips = new THREE.Mesh(new THREE.TubeGeometry(mouthCurve, 12, 0.0038, 8, false), lipMat);
  headGroup.add(lips);
  photoReplacedMeshes.push(lips);

  // Realistic Multi-Layer 3D Eyes with Limbal Ring, Corneal Catchlight & Arched Eyebrows
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const limbalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.faceProfile.eyeColor).multiplyScalar(0.45),
    roughness: 0.25,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(params.faceProfile.eyeColor),
    roughness: 0.28,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.06,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const eyeSpread = 0.033 * params.faceProfile.noseBridgeWidth;
  [-1, 1].forEach((side) => {
    const ex = side * eyeSpread;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0114, 12, 10), scleraMat);
    sclera.scale.set(1.14, 0.84, 0.72);
    sclera.position.set(ex, 0.018, 0.095);

    const limbal = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 10, 8), limbalMat);
    limbal.scale.set(1, 1, 0.42);
    limbal.position.set(ex, 0.018, 0.1018);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0061, 10, 8), irisMat);
    iris.scale.set(1, 1, 0.44);
    iris.position.set(ex, 0.018, 0.1026);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0033, 8, 6), pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(ex, 0.018, 0.1048);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 6, 6), glintMat);
    glint.position.set(ex + 0.0022, 0.0205, 0.106);

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
      params.skinBaseMat
    );
    upperLid.scale.set(1.16, 0.88, 0.76);
    upperLid.position.set(ex, 0.0196, 0.0956);
    upperLid.rotation.x = -0.32;

    const lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0117, 10, 6, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.35),
      params.skinBaseMat
    );
    lowerLid.scale.set(1.14, 0.8, 0.74);
    lowerLid.position.set(ex, 0.0165, 0.0952);
    lowerLid.rotation.x = 0.22;

    // Arched organic eyebrow curve (no blocky BoxGeometry)
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex - side * 0.014, 0.0365, 0.101),
      new THREE.Vector3(ex + side * 0.002, 0.0415, 0.1045),
      new THREE.Vector3(ex + side * 0.0155, 0.0355, 0.0985),
    ]);
    const brow = new THREE.Mesh(
      new THREE.TubeGeometry(browCurve, 10, 0.0034, 6, false),
      params.hairMat
    );

    headGroup.add(sclera, limbal, iris, pupil, glint, upperLid, lowerLid, brow);
    photoReplacedMeshes.push(sclera, limbal, iris, pupil, glint, upperLid, lowerLid, brow);
  });

  const hairStyle = params.hairStyle ?? 'short';
  if (!params.cap) {
    if (hairStyle === 'short') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.116, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.49),
        params.hairMat
      );
      cap.scale.set(0.92, 1.09, 1.02);
      cap.position.y = 0.024;
      cap.rotation.x = -0.26;
      const frontWave = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), params.hairMat);
      frontWave.scale.set(1.22, 0.42, 0.72);
      frontWave.position.set(0, 0.094, 0.045);
      frontWave.rotation.x = -0.18;
      headGroup.add(cap, frontWave);
    } else if (hairStyle === 'fade') {
      const fadeBase = new THREE.Mesh(
        new THREE.SphereGeometry(0.1145, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
        params.hairMat
      );
      fadeBase.scale.set(0.91, 1.05, 0.99);
      fadeBase.position.y = 0.032;
      fadeBase.rotation.x = -0.22;
      const topCrown = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), params.hairMat);
      topCrown.scale.set(0.94, 0.56, 1.12);
      topCrown.position.set(0, 0.104, 0.008);
      topCrown.rotation.x = -0.12;
      headGroup.add(fadeBase, topCrown);
    } else if (hairStyle === 'afro') {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.144, 22, 18), params.hairMat);
      afro.position.set(0, 0.044, -0.018);
      const puffL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), params.hairMat);
      puffL.position.set(-0.075, 0.055, -0.02);
      const puffR = puffL.clone();
      puffR.position.x = 0.075;
      headGroup.add(afro, puffL, puffR);
    } else if (hairStyle === 'mohawk') {
      const mohawkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.088, 0.082),
        new THREE.Vector3(0, 0.132, 0.035),
        new THREE.Vector3(0, 0.136, -0.025),
        new THREE.Vector3(0, 0.072, -0.095),
      ]);
      const crest = new THREE.Mesh(
        new THREE.TubeGeometry(mohawkCurve, 18, 0.026, 10, false),
        params.hairMat
      );
      crest.scale.set(0.86, 1.18, 1.0);
      headGroup.add(crest);
    } else if (hairStyle === 'long') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.117, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
        params.hairMat
      );
      cap.scale.set(0.92, 1.08, 1.02);
      cap.position.y = 0.024;
      cap.rotation.x = -0.22;
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, -0.09),
        new THREE.Vector3(0, -0.05, -0.115),
        new THREE.Vector3(0, -0.14, -0.105),
      ]);
      const tail = new THREE.Mesh(
        new THREE.TubeGeometry(tailCurve, 14, 0.044, 10, false),
        params.hairMat
      );
      headGroup.add(cap, tail);
    }
  } else {
    const capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(params.capColor ?? '#0f172a'),
      roughness: 0.72,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.119, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    dome.position.y = 0.028;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.094, 0.012, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      capMat
    );
    brim.position.set(0, 0.042, 0.098);
    brim.rotation.x = 0.08;
    headGroup.add(dome, brim);
  }

  const beard = params.beardStyle ?? 'none';
  if (beard === 'full') {
    const jawHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.111, 20, 14, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
      params.hairMat
    );
    jawHair.scale.set(0.84 * params.faceProfile.jawWidth, 1.06, 1.01);
    jawHair.position.set(0, -0.014, 0.006);
    headGroup.add(jawHair);
    photoReplacedMeshes.push(jawHair);
  } else if (beard === 'goatee') {
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), params.hairMat);
    chinBeard.scale.set(0.95, 0.85, 0.65);
    chinBeard.position.set(0, -0.078, 0.086);
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.026, -0.036, 0.096),
      new THREE.Vector3(0, -0.03, 0.108),
      new THREE.Vector3(0.026, -0.036, 0.096),
    ]);
    const stache = new THREE.Mesh(
      new THREE.TubeGeometry(stacheCurve, 10, 0.0055, 6, false),
      params.hairMat
    );
    headGroup.add(chinBeard, stache);
    photoReplacedMeshes.push(chinBeard, stache);
  }

  if (params.glasses) {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22, metalness: 0.78 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const rimGeo = new THREE.TorusGeometry(0.022, 0.0032, 8, 18);
    const lensGeo = new THREE.CircleGeometry(0.02, 16);
    const leftRim = new THREE.Mesh(rimGeo, frameMat);
    leftRim.position.set(-eyeSpread, 0.018, 0.112);
    const rightRim = leftRim.clone();
    rightRim.position.x = eyeSpread;
    const leftLens = new THREE.Mesh(lensGeo, lensMat);
    leftLens.position.set(-eyeSpread, 0.018, 0.112);
    const rightLens = leftLens.clone();
    rightLens.position.x = eyeSpread;
    const bridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0028, 0.0028, eyeSpread * 1.15, 8),
      frameMat
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.02, 0.113);
    headGroup.add(leftRim, rightRim, leftLens, rightLens, bridge);
  }

  return photoReplacedMeshes;
}

export function buildPlayerRig(
  player: SquadPlayer,
  colors: ClubColors,
  shadowTexture: THREE.Texture,
  maxAnisotropy: number,
  enableShadows: boolean,
  kitContext?: LicensedKitBuildContext
): PlayerRig {
  const root = new THREE.Group();
  const isGk = player.position === 'GOL';
  const {
    hScale,
    muscleFactor,
    shoulderMult,
    chestDepthMult,
    waistMult,
    limbMult,
    armMult,
    thighMult,
    calfMult,
    neckMult,
    pectoralLift,
  } = resolveBodyDimensions(player);
  const licensed = resolveLicensedKitMetadata(
    kitContext?.club,
    kitContext?.sponsorOverride,
    kitContext?.kitChoice
  );
  const appearance = resolvePlayerAppearanceHint(player);
  const styledPlayer: SquadPlayer = {
    ...player,
    skinTone: appearance.skinTone,
    hairColor: appearance.hairColor,
    hairStyle: appearance.hairStyle,
    beardStyle: appearance.beardStyle,
  };
  const faceProfile = resolvePlayerFaceProfile(styledPlayer);

  const clothUniforms: PlayerClothUniforms = {
    uClothTime: { value: 0 },
    uClothSpeed: { value: 0 },
    uClothImpact: { value: 0 },
    uClothImpactDir: { value: 1 },
    uClothSweat: { value: 0 },
  };

  // Grounded contact shadow disc at y = 0.025
  const shadowGeo = new THREE.PlaneGeometry(1.42, 1.42);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.6,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const body = new THREE.Group();
  body.scale.set(1, hScale, 1);
  root.add(body);

  let realPhotoApplied = false;
  let realPhotoSkinHex: string | undefined;
  let photoReplacedMeshes: THREE.Object3D[] = [];
  let skinMatRef: THREE.MeshPhysicalMaterial | null = null;
  const handleRealPhotoApplied = (sampledSkinHex?: string) => {
    realPhotoApplied = true;
    if (sampledSkinHex) {
      realPhotoSkinHex = sampledSkinHex;
      if (skinMatRef) {
        skinMatRef.color.set(sampledSkinHex);
      }
    }
    photoReplacedMeshes.forEach((m) => {
      m.visible = false;
    });
  };

  const skinBumpMap = getSharedSkinBumpMap(maxAnisotropy);
  const faceTex = createPlayerFaceTexture(
    styledPlayer,
    faceProfile,
    maxAnisotropy,
    licensed.clubName,
    handleRealPhotoApplied
  );
  const headSkinMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    bumpMap: skinBumpMap,
    bumpScale: 0.0022,
    roughness: 0.45,
    metalness: 0.02,
    clearcoat: 0.16,
    clearcoatRoughness: 0.52,
  });
  const skinRough = THREE.MathUtils.lerp(0.50, 0.40, THREE.MathUtils.clamp(muscleFactor, 0, 1));
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(realPhotoSkinHex ?? styledPlayer.skinTone),
    bumpMap: skinBumpMap,
    bumpScale: 0.0020,
    roughness: skinRough,
    metalness: 0.02,
    clearcoat: 0.16 + muscleFactor * 0.10,
    clearcoatRoughness: 0.48,
  });
  skinMatRef = skinMat;
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(styledPlayer.hairColor),
    roughness: 0.86,
    metalness: 0.0,
  });

  const { normalMap: fabricNormalMap, roughnessMap: jerseyRoughnessMap } = getSharedFabricPbrMaps(maxAnisotropy);
  const fabricSheen = new THREE.Color('#e2e8f0');

  const isTracksuitOutfit = kitContext?.outfitMode === 'tracksuit';

  const jerseyTex = isTracksuitOutfit
    ? createTracksuitJacketTexture(colors, maxAnisotropy, licensed.clubShortName)
    : createJerseyTexture(
        colors,
        player.number,
        isGk,
        maxAnisotropy,
        licensed,
        player.name
      );
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    normalMap: fabricNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: jerseyRoughnessMap,
    roughness: isTracksuitOutfit ? 0.68 : 0.88,
    metalness: 0.03,
    sheen: 0.44,
    sheenRoughness: 0.68,
    sheenColor: fabricSheen,
  });
  applyDynamicClothPhysics(jerseyMat, clothUniforms, 'torso');

  const sleeveTex = isTracksuitOutfit
    ? null
    : createSleeveTexture(colors, isGk, maxAnisotropy, licensed);
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: isTracksuitOutfit ? new THREE.Color(colors.primary || '#111827') : new THREE.Color('#ffffff'),
    map: sleeveTex ?? undefined,
    normalMap: fabricNormalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.72,
    metalness: 0.03,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: fabricSheen,
  });
  applyDynamicClothPhysics(sleeveMat, clothUniforms, 'sleeve');

  const trackPantsColor = '#0f172a';
  const shortsPlainMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isTracksuitOutfit ? trackPantsColor : isGk ? '#0f172a' : colors.shorts),
    normalMap: fabricNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.7,
    metalness: 0.04,
    sheen: 0.28,
    sheenRoughness: 0.75,
    sheenColor: fabricSheen,
  });
  applyDynamicClothPhysics(shortsPlainMat, clothUniforms, 'shorts');

  const shortsNumberTex = isTracksuitOutfit
    ? null
    : createShortsTexture(colors, player.number, isGk, maxAnisotropy, licensed);
  const shortsNumberMat = new THREE.MeshPhysicalMaterial({
    color: isTracksuitOutfit ? new THREE.Color(trackPantsColor) : new THREE.Color('#ffffff'),
    map: shortsNumberTex ?? undefined,
    normalMap: fabricNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.7,
    metalness: 0.04,
    sheen: 0.28,
    sheenRoughness: 0.75,
    sheenColor: fabricSheen,
  });
  applyDynamicClothPhysics(shortsNumberMat, clothUniforms, 'shorts');

  const socksTex = isTracksuitOutfit
    ? null
    : createSocksTexture(colors, isGk, maxAnisotropy, licensed);
  const sockMat = new THREE.MeshPhysicalMaterial({
    color: isTracksuitOutfit ? new THREE.Color(trackPantsColor) : new THREE.Color('#ffffff'),
    map: socksTex ?? undefined,
    normalMap: fabricNormalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.24,
    sheenRoughness: 0.78,
    sheenColor: fabricSheen,
  });
  applyDynamicClothPhysics(sockMat, clothUniforms, 'sock');

  const tapeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isTracksuitOutfit ? '#e2e8f0' : '#f8fafc'),
    roughness: 0.88,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isTracksuitOutfit ? '#f8fafc' : player.bootColor ?? '#111827'),
    roughness: isTracksuitOutfit ? 0.45 : 0.2,
    metalness: isTracksuitOutfit ? 0.08 : 0.34,
    clearcoat: isTracksuitOutfit ? 0.25 : 0.78,
    clearcoatRoughness: 0.18,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f1f5f9'),
    roughness: 0.35,
    metalness: 0.2,
  });

  // Contoured Pelvis / Shorts Waist (grounded inside articulated pelvisGroup at y = 0.79)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.79, 0);
  body.add(pelvisGroup);

  const pelvisGeo = createMuscularLathe(
    [
      [0.165 * waistMult, -0.1],
      [0.194 * waistMult, -0.02],
      [0.186 * waistMult, 0.055],
      [0.168 * waistMult, 0.1],
    ],
    16
  );
  pelvisGeo.scale(1.06, 1, 0.78);
  pelvisGeo.computeVertexNormals();
  const pelvis = new THREE.Mesh(pelvisGeo, shortsPlainMat);
  pelvis.castShadow = enableShadows;
  pelvis.receiveShadow = enableShadows;
  pelvisGroup.add(pelvis);

  // Articulated Upper-Body Spine Group (pivots at waist y = 0.86)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0);
  body.add(torsoGroup);

  // FIFA-grade sculpted V-taper torso with pectorals, trapezius & GPU cloth simulation
  // Rotation -PI/2 places U=0.25 at +Z (front chest) and U=0.75 at -Z (back surname & number)
  const torsoGeo = createAthleticTorsoGeometry(shoulderMult, waistMult, chestDepthMult, pectoralLift);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.y = 0.29;
  torso.rotation.y = -Math.PI * 0.5;
  torso.castShadow = enableShadows;
  torso.receiveShadow = enableShadows;
  torsoGroup.add(torso);

  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.615, 0);
  torsoGroup.add(neckGroup);

  // Sculpted jersey neckline collar ring (contrast club secondary/accent trim)
  const collarTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.086 * neckMult, 0.014, 10, 22),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isGk ? '#0f172a' : colors.secondary || '#f8fafc'),
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  collarTrim.rotation.x = Math.PI / 2 + 0.14;
  collarTrim.position.set(0, -0.045, 0.012);
  collarTrim.scale.set(1.06, 0.92, 1.0);
  neckGroup.add(collarTrim);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056 * neckMult, 0.072 * neckMult, 0.125, 16),
    skinMat
  );
  neckGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.12, 0);
  neckGroup.add(headGroup);
  photoReplacedMeshes = addHeadFeatures(headGroup, {
    headSkinMat,
    skinBaseMat: skinMat,
    hairMat,
    faceProfile,
    hairStyle: styledPlayer.hairStyle,
    beardStyle: styledPlayer.beardStyle,
    enableShadows,
  });
  if (realPhotoApplied) {
    handleRealPhotoApplied(realPhotoSkinHex);
  }

  // Multi-Joint Articulated Muscular Arms (Deltoid -> Bicep Sleeve -> Elbow -> Forearm -> Sculpted Hand/Glove)
  const bicepPeak = 1.0 + Math.max(0, muscleFactor - 0.45) * 0.30;
  const armUpperGeo = createMuscularLathe(
    [
      [0.047 * armMult, -0.12],
      [0.056 * armMult, -0.05],
      [0.066 * armMult * bicepPeak, 0.02],
      [0.066 * armMult * bicepPeak, 0.09],
      [0.052 * armMult, 0.12],
    ],
    14
  );
  const armForeGeo = createMuscularLathe(
    [
      [0.031 * armMult, -0.13],
      [0.041 * armMult, -0.03],
      [0.052 * armMult * (1 + (bicepPeak - 1) * 0.65), 0.06],
      [0.048 * armMult, 0.13],
    ],
    12
  );

  const gkLatexMat = isGk
    ? new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#f8fafc'),
        roughness: 0.34,
        metalness: 0.02,
        clearcoat: 0.18,
        clearcoatRoughness: 0.42,
      })
    : null;
  const gkBackhandMat = isGk
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(colors.accent || '#0f172a'),
        roughness: 0.72,
        metalness: 0.06,
      })
    : null;
  const gkStrapMat = isGk
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(colors.secondary || '#111827'),
        roughness: 0.82,
        metalness: 0.02,
      })
    : null;

  const buildArm = (
    side: -1 | 1
  ): { shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.252 * shoulderMult), 0.525, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.064 * armMult * bicepPeak, 12, 10), sleeveMat);
    shoulderCap.scale.set(0.96, 1.08, 0.94);
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(armUpperGeo, sleeveMat);
    upperArm.position.y = -0.12;
    upperArm.rotation.y = side === -1 ? Math.PI : 0;
    upperArm.castShadow = enableShadows;
    shoulder.add(upperArm);

    if (side === -1 && (player.number === 10 || player.number === 4)) {
      const armband = new THREE.Mesh(
        new THREE.CylinderGeometry(0.059 * armMult, 0.057 * armMult, 0.042, 12),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.4 })
      );
      armband.position.y = -0.2;
      shoulder.add(armband);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.245, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.046 * armMult, 10, 8),
      isTracksuitOutfit ? sleeveMat : skinMat
    );
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(armForeGeo, isTracksuitOutfit ? sleeveMat : skinMat);
    forearm.position.y = -0.135;
    forearm.castShadow = enableShadows;
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.262, 0.004);
    elbow.add(wrist);

    const wristJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.028 * armMult, 8, 6),
      isTracksuitOutfit ? sleeveMat : skinMat
    );
    wrist.add(wristJoint);

    const sculptedHand = buildSculptedHandGroup({
      side,
      isGk: isTracksuitOutfit ? false : isGk,
      limbMult,
      skinMat,
      gkLatexMat,
      gkBackhandMat,
      gkStrapMat,
      enableShadows,
    });
    wrist.add(sculptedHand);

    return { shoulder, elbow, wrist };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);
  torsoGroup.add(leftArmBuilt.shoulder, rightArmBuilt.shoulder);

  // Multi-Joint Articulated Muscular Legs (Quad Thigh/Shorts -> Knee -> Gastrocnemius Calf Sock -> Aerodynamic Cleat)
  const quadPeak = 1.0 + Math.max(0, muscleFactor - 0.45) * 0.28;
  const thighGeo = createMuscularLathe(
    [
      [0.074 * thighMult, -0.15],
      [0.094 * thighMult * quadPeak, -0.05],
      [0.107 * thighMult * quadPeak, 0.06],
      [0.105 * thighMult, 0.15],
    ],
    16
  );
  const calfPeak = 1.0 + Math.max(0, muscleFactor - 0.45) * 0.26;
  const calfSockGeo = createMuscularLathe(
    [
      [0.041 * calfMult, -0.135],
      [0.048 * calfMult, -0.06],
      [0.073 * calfMult * calfPeak, 0.035],
      [0.066 * calfMult, 0.11],
      [0.062 * calfMult, 0.135],
    ],
    16
  );
  const bootGeo = createAerodynamicBootGeometry();

  const buildLeg = (
    side: -1 | 1
  ): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * (0.112 * waistMult), 0.74, 0);

    const thigh = new THREE.Mesh(thighGeo, side === 1 ? shortsNumberMat : shortsPlainMat);
    thigh.position.y = -0.14;
    thigh.rotation.y = side === 1 ? -Math.PI * 0.5 : 0;
    thigh.castShadow = enableShadows;
    hip.add(thigh);

    const upperKneeSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.069 * thighMult, 0.061 * calfMult, 0.08, 12),
      isTracksuitOutfit ? shortsPlainMat : skinMat
    );
    upperKneeSkin.position.y = -0.31;
    hip.add(upperKneeSkin);

    const knee = new THREE.Group();
    knee.position.set(0, -0.35, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.059 * calfMult, 10, 8),
      isTracksuitOutfit ? shortsPlainMat : skinMat
    );
    knee.add(kneeCap);

    // Muscular sculpted soccer sock (meiões) for dynamic knit compression folds during sprints & tackles
    const sock = new THREE.Mesh(calfSockGeo, sockMat);
    sock.position.y = -0.15;
    sock.rotation.y = -Math.PI * 0.5;
    sock.castShadow = enableShadows;
    knee.add(sock);

    const ankleTape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045 * calfMult, 0.043 * calfMult, 0.035, 10),
      tapeMat
    );
    ankleTape.position.y = -0.285;
    knee.add(ankleTape);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.31, 0);
    knee.add(ankle);

    const ankleJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.038 * calfMult, 8, 6),
      tapeMat
    );
    ankle.add(ankleJoint);

    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.02, 0.032);
    boot.castShadow = enableShadows;
    ankle.add(boot);

    // Sculpted rounded soleplate + 6 molded cleat studs (no boxy slab)
    const solePlate = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.14, 6, 12),
      soleMat
    );
    solePlate.rotation.x = Math.PI / 2;
    solePlate.scale.set(1.08, 1.0, 0.3);
    solePlate.position.set(0, -0.052, 0.044);
    ankle.add(solePlate);

    const studGeo = new THREE.CylinderGeometry(0.0085, 0.006, 0.018, 8);
    const studMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.65 });
    const studCoords: Array<[number, number]> = [
      [-0.026, -0.022],
      [0.026, -0.022],
      [-0.03, 0.068],
      [0.03, 0.068],
      [-0.024, 0.118],
      [0.024, 0.118],
    ];
    studCoords.forEach(([sx, sz]) => {
      const stud = new THREE.Mesh(studGeo, studMat);
      stud.position.set(sx, -0.065, sz);
      ankle.add(stud);
    });

    return { hip, knee, ankle };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  body.add(leftLegBuilt.hip, rightLegBuilt.hip);

  return {
    root,
    body,
    pelvisGroup,
    torsoGroup,
    torso,
    neckGroup,
    headGroup,
    leftArm: leftArmBuilt.shoulder,
    leftElbow: leftArmBuilt.elbow,
    leftWrist: leftArmBuilt.wrist,
    rightArm: rightArmBuilt.shoulder,
    rightElbow: rightArmBuilt.elbow,
    rightWrist: rightArmBuilt.wrist,
    leftLeg: leftLegBuilt.hip,
    leftKnee: leftLegBuilt.knee,
    leftAnkle: leftLegBuilt.ankle,
    rightLeg: rightLegBuilt.hip,
    rightKnee: rightLegBuilt.knee,
    rightAnkle: rightLegBuilt.ankle,
    contactShadow,
    clothUniforms,
  };
}

export function buildCoachRig(
  coach: CustomCoachProfile,
  clubColors: ClubColors,
  shadowTexture: THREE.Texture,
  enableShadows: boolean
): PlayerRig {
  const root = new THREE.Group();
  const hScale = THREE.MathUtils.clamp((coach.heightCm || 178) / 178, 0.9, 1.12);
  const { shoulderMult, waistMult, limbMult } = resolveBodyDimensions({
    name: coach.name,
    isCustomPlayer: true,
    heightScale: hScale,
    bodyType: coach.buildType,
    position: 'MEI',
  });

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.55 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const body = new THREE.Group();
  body.scale.set(1, hScale, 1);
  root.add(body);

  const coachSynthetic: SquadPlayer = {
    number: 0,
    name: coach.name,
    position: 'MEI',
    rating: 80,
    pace: 60,
    shooting: 60,
    passing: 75,
    age: 46,
    skinTone: coach.skinTone,
    hairColor: coach.hairColor,
    hairStyle: coach.hairStyle,
    beardStyle: coach.beardStyle,
  };
  const faceProfile = resolvePlayerFaceProfile(coachSynthetic);
  const faceTex = createPlayerFaceTexture(coachSynthetic, faceProfile, 1);

  const headSkinMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.55,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(coach.skinTone), roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(coach.hairColor), roughness: 0.85 });

  const isTracksuit = coach.outfit === 'agasalho_clube' || coach.outfit === 'jaqueta_bone';
  const jacketColor =
    coach.outfit === 'agasalho_clube' ? clubColors.primary : coach.suitColor || '#1e293b';
  const pantsColor =
    coach.outfit === 'agasalho_clube'
      ? '#0f172a'
      : coach.outfit === 'social_esportivo'
      ? '#334155'
      : coach.suitColor || '#1e293b';

  const jacketMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(jacketColor),
    roughness: isTracksuit ? 0.65 : 0.48,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pantsColor),
    roughness: 0.68,
    metalness: 0.04,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const tieMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coach.accentColor || clubColors.accent || '#fbbf24'),
    roughness: 0.42,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.3 });

  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.79, 0);
  body.add(pelvisGroup);

  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195 * waistMult, 0.205 * waistMult, 0.2, 14),
    pantsMat
  );
  pelvis.castShadow = enableShadows;
  pelvisGroup.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0);
  body.add(torsoGroup);

  const torso = new THREE.Mesh(createAthleticTorsoGeometry(shoulderMult, waistMult), jacketMat);
  torso.position.y = 0.29;
  torso.rotation.y = -Math.PI * 0.5;
  torso.castShadow = enableShadows;
  torsoGroup.add(torso);

  if (!isTracksuit) {
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.04), shirtMat);
    shirtFront.position.set(0, 0.42, 0.145 * shoulderMult);
    torsoGroup.add(shirtFront);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.28, 0.05), tieMat);
    tie.position.set(0, 0.39, 0.155 * shoulderMult);
    torsoGroup.add(tie);
  } else {
    const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.52, 0.03), tieMat);
    zipLine.position.set(0, 0.29, 0.148 * shoulderMult);
    torsoGroup.add(zipLine);
  }

  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.615, 0);
  torsoGroup.add(neckGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.072, 0.125, 10), skinMat);
  neckGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.12, 0);
  neckGroup.add(headGroup);
  addHeadFeatures(headGroup, {
    headSkinMat,
    skinBaseMat: skinMat,
    hairMat,
    faceProfile,
    hairStyle: coach.hairStyle,
    beardStyle: coach.beardStyle,
    glasses: coach.glasses,
    cap: coach.cap || coach.outfit === 'jaqueta_bone',
    capColor: clubColors.primary,
    enableShadows,
  });

  const buildArm = (side: -1 | 1, withClipboard: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.275 * shoulderMult), 0.53, 0);
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * limbMult, 0.056 * limbMult, 0.24, 10),
      jacketMat
    );
    upper.position.y = -0.12;
    upper.castShadow = enableShadows;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.245, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * limbMult, 0.046 * limbMult, 0.25, 10),
      jacketMat
    );
    forearm.position.y = -0.13;
    forearm.castShadow = enableShadows;
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.255, 0.004);
    elbow.add(wrist);

    const hand = buildSculptedHandGroup({
      side,
      isGk: false,
      limbMult,
      skinMat,
      enableShadows,
    });
    wrist.add(hand);

    if (withClipboard) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.018, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
      );
      board.position.set(0, -0.025, 0.086);
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(0.15, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 })
      );
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(0, -0.014, 0.086);
      wrist.add(board, sheet);
    }

    return { shoulder, elbow, wrist };
  };

  const leftArmBuilt = buildArm(-1, true);
  const rightArmBuilt = buildArm(1, false);
  torsoGroup.add(leftArmBuilt.shoulder, rightArmBuilt.shoulder);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * (0.115 * waistMult), 0.74, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098 * limbMult, 0.082 * limbMult, 0.34, 12),
      pantsMat
    );
    thigh.position.y = -0.16;
    thigh.castShadow = enableShadows;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.35, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078 * limbMult, 0.062 * limbMult, 0.31, 12),
      pantsMat
    );
    shin.position.y = -0.16;
    shin.castShadow = enableShadows;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.31, 0);
    knee.add(ankle);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.064, 0.225), shoeMat);
    shoe.position.set(0, -0.035, 0.04);
    shoe.castShadow = enableShadows;
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  body.add(leftLegBuilt.hip, rightLegBuilt.hip);

  return {
    root,
    body,
    pelvisGroup,
    torsoGroup,
    torso,
    neckGroup,
    headGroup,
    leftArm: leftArmBuilt.shoulder,
    leftElbow: leftArmBuilt.elbow,
    leftWrist: leftArmBuilt.wrist,
    rightArm: rightArmBuilt.shoulder,
    rightElbow: rightArmBuilt.elbow,
    rightWrist: rightArmBuilt.wrist,
    leftLeg: leftLegBuilt.hip,
    leftKnee: leftLegBuilt.knee,
    leftAnkle: leftLegBuilt.ankle,
    rightLeg: rightLegBuilt.hip,
    rightKnee: rightLegBuilt.knee,
    rightAnkle: rightLegBuilt.ankle,
    contactShadow,
  };
}

export interface CharacterKinematicsParams {
  dt: number;
  elapsed: number;
  speed: number;
  gaitPhase: number;
  mode:
    | 'idle'
    | 'run'
    | 'shield'
    | 'trap'
    | 'skill'
    | 'duel'
    | 'fall'
    | 'kick'
    | 'tackle'
    | 'celebrate'
    | 'dive'
    | 'coach_sideline'
    | 'coach_angry'
    | 'coach_calm'
    | 'bench_cheer'
    | 'seated_plane'
    | 'seated_bus'
    | 'tunnel_walk'
    | 'locker_listen'
    | 'locker_drink'
    | 'locker_celebrate'
    | 'locker_disappointed'
    | 'coach_tactics'
    | 'trophy_lift'
    | 'trophy_cheer';
  trophyLiftProgress?: number; // 0 (grab/crouch) -> 1 (hold high overhead)
  kickProgress?: number; // 0 (start windup) -> 1 (end follow-through)
  trapProgress?: number; // 0 -> 1 cushioned first-touch control
  skillProgress?: number; // 0 -> 1 stepover / body feint
  duelProgress?: number; // 0 -> 1 shoulder-to-shoulder physical duel
  tackleProgress?: number; // 0 -> 1 sliding challenge
  fallProgress?: number; // 0 (impact) -> 0.5 (ground) -> 1 (rising up)
  fallDir?: number; // -1 or 1 lateral tumble direction
  turnLean?: number; // -0.35..0.35 inward banking during sharp turns
  offBalanceAmount?: number; // -1..1 off-balance physical contact stagger
  celebrationStyle?: FcCelebrationStyle;
  preferredFoot?: 'Direito' | 'Esquerdo';
  runningStyle?: RunningStyleId;
  shootingStyle?: ShootingStyleId;
  diveDir?: number;
  diveProgress?: number;
  sidelineStyle?: CoachSidelineStyle;
}

export function animateArticulatedCharacter(rig: PlayerRig, p: CharacterKinematicsParams) {
  const dt = Number.isFinite(p.dt) ? Math.max(0.001, Math.min(0.1, p.dt)) : 0.016;
  const elapsed = Number.isFinite(p.elapsed) ? p.elapsed : 0;
  const speed = Number.isFinite(p.speed) ? p.speed : 0;
  const gaitPhase = Number.isFinite(p.gaitPhase) ? p.gaitPhase : elapsed * 6;
  const mode = p.mode;
  const runStyle = p.runningStyle ?? 'explosivo';
  const shootStyle = p.shootingStyle ?? 'colocado';
  const kickRight = (p.preferredFoot ?? 'Direito') !== 'Esquerdo';

  let targetBodyRotX = 0;
  let targetBodyRotZ = 0;
  let targetBodyPosY = 0;
  let targetPelvisRotX = 0;
  let targetPelvisRotY = 0;
  let targetPelvisRotZ = 0;
  let targetTorsoRotX = 0;
  let targetTorsoRotY = 0;
  let targetTorsoRotZ = 0;
  let targetNeckRotX = 0;
  let targetNeckRotY = 0;
  let targetHeadRotX = 0;
  let targetHeadRotY = 0;

  let lArmX = -0.08;
  let lArmZ = -0.14;
  let lElbowX = -0.32;
  let lElbowZ = 0.06;
  let lWristX = -0.06;
  let lWristZ = 0;
  let rArmX = -0.08;
  let rArmZ = 0.14;
  let rElbowX = -0.32;
  let rElbowZ = -0.06;
  let rWristX = -0.06;
  let rWristZ = 0;

  let lLegX = 0;
  let lLegZ = 0;
  let lKneeX = 0.08;
  let lAnkleX = 0;
  let lAnkleZ = 0;
  let rLegX = 0;
  let rLegZ = 0;
  let rKneeX = 0.08;
  let rAnkleX = 0;
  let rAnkleZ = 0;

  if (mode === 'dive') {
    const dp = p.diveProgress ?? 1;
    const dDir = p.diveDir ?? 1;
    targetBodyRotZ = dDir * 1.18 * dp;
    targetBodyPosY = 0.38 * dp;
    targetPelvisRotZ = -dDir * 0.12 * dp;
    targetTorsoRotZ = dDir * 0.14 * dp;
    targetNeckRotX = -0.22 * dp;
    targetHeadRotY = -dDir * 0.35 * dp;
    lArmX = -2.28 * dp;
    rArmX = -2.28 * dp;
    lArmZ = -0.32 * dp;
    rArmZ = 0.32 * dp;
    lElbowX = -0.16;
    rElbowX = -0.16;
    lWristX = -0.22 * dp;
    rWristX = -0.22 * dp;
    lKneeX = 0.48 * dp;
    rKneeX = 0.24 * dp;
    lAnkleX = 0.42 * dp;
    rAnkleX = 0.38 * dp;
  } else if (mode === 'fall') {
    // Realistic 3-phase knockdown: stumble (0..0.32) -> pitch impact (0.32..0.68) -> push-up recovery (0.68..1.0)
    const fp = THREE.MathUtils.clamp(p.fallProgress ?? 0.45, 0, 1);
    const fDir = p.fallDir ?? 1;
    const downArc =
      fp < 0.32 ? fp / 0.32 : fp < 0.68 ? 1.0 : Math.max(0, 1 - (fp - 0.68) / 0.32);
    targetBodyRotX = 1.24 * downArc;
    targetBodyRotZ = fDir * 0.42 * downArc;
    targetBodyPosY = -0.62 * downArc;
    targetPelvisRotY = -fDir * 0.22 * downArc;
    targetTorsoRotX = fp > 0.66 ? -0.32 * downArc : 0.22 * downArc;
    targetTorsoRotY = fDir * 0.28 * downArc;
    targetNeckRotX = fp > 0.66 ? -0.35 * downArc : -0.18 * downArc;
    lArmX = -1.15 * downArc;
    rArmX = -1.15 * downArc;
    lArmZ = -0.65 * downArc;
    rArmZ = 0.65 * downArc;
    lElbowX = fp > 0.65 ? -0.95 : -0.45;
    rElbowX = fp > 0.65 ? -0.95 : -0.45;
    lWristX = 0.55 * downArc;
    rWristX = 0.55 * downArc;
    lLegX = 0.25 * downArc;
    rLegX = -0.22 * downArc;
    lKneeX = 0.85 * downArc;
    rKneeX = 0.65 * downArc;
    lAnkleX = 0.35 * downArc;
    rAnkleX = 0.35 * downArc;
  } else if (mode === 'shield') {
    // Low center of gravity, wide protective arms/elbows boxing out opponent while guarding the ball
    const step = speed > 0.4 ? Math.sin(gaitPhase * 0.85) * 0.32 : 0;
    const sway = Math.sin(elapsed * 4.2) * 0.05;
    targetBodyPosY = -0.11;
    targetPelvisRotY = (kickRight ? 0.16 : -0.16) - sway * 0.6;
    targetPelvisRotZ = sway * 0.4;
    targetTorsoRotX = 0.24;
    targetTorsoRotY = (kickRight ? -0.24 : 0.24) + sway;
    targetNeckRotX = -0.16;
    targetNeckRotY = kickRight ? 0.14 : -0.14;
    lArmX = -0.52;
    rArmX = -0.52;
    lArmZ = -0.78;
    rArmZ = 0.78;
    lElbowX = -0.94;
    rElbowX = -0.94;
    lElbowZ = 0.22;
    rElbowZ = -0.22;
    lWristX = -0.18;
    rWristX = -0.18;
    lLegX = -0.22 + step;
    rLegX = 0.14 - step;
    lLegZ = -0.14;
    rLegZ = 0.14;
    lKneeX = 0.48 + Math.max(0, -step) * 0.35;
    rKneeX = 0.48 + Math.max(0, step) * 0.35;
    lAnkleX = -0.18 + Math.max(0, step) * 0.22;
    rAnkleX = -0.18 + Math.max(0, -step) * 0.22;
    lAnkleZ = 0.08;
    rAnkleZ = -0.08;
    targetHeadRotX = -0.14;
    targetHeadRotY = kickRight ? 0.18 : -0.18;
  } else if (mode === 'trap') {
    // Cushioned athletic first touch: planted support leg bends while receiving foot cradles the ball
    const tp = THREE.MathUtils.clamp(p.trapProgress ?? 0.5, 0, 1);
    const arc = Math.sin(tp * Math.PI);
    const sign = kickRight ? 1 : -1;
    targetBodyPosY = -0.08 * arc;
    targetPelvisRotY = -sign * 0.22 * arc;
    targetTorsoRotX = 0.14 * arc;
    targetTorsoRotY = sign * 0.24 * arc;
    targetTorsoRotZ = -sign * 0.1 * arc;
    targetNeckRotX = 0.16 * arc;
    lArmX = -0.35;
    rArmX = -0.35;
    lArmZ = -0.74 * arc - 0.18;
    rArmZ = 0.74 * arc + 0.18;
    lElbowX = -0.68;
    rElbowX = -0.68;
    if (kickRight) {
      rLegX = -0.68 * arc;
      rLegZ = 0.22 * arc;
      rKneeX = 0.78 * arc + 0.1;
      rAnkleX = -0.34 * arc;
      rAnkleZ = -0.22 * arc;
      lLegX = 0.12 * arc;
      lKneeX = 0.42 * arc + 0.08;
      lAnkleX = -0.16 * arc;
    } else {
      lLegX = -0.68 * arc;
      lLegZ = -0.22 * arc;
      lKneeX = 0.78 * arc + 0.1;
      lAnkleX = -0.34 * arc;
      lAnkleZ = 0.22 * arc;
      rLegX = 0.12 * arc;
      rKneeX = 0.42 * arc + 0.08;
      rAnkleX = -0.16 * arc;
    }
    targetHeadRotX = 0.2 * arc;
  } else if (mode === 'skill') {
    // Stepover / body feint burst: fast hip drop, circular foot sweep & reactive torso twist
    const sp = THREE.MathUtils.clamp(p.skillProgress ?? 0.5, 0, 1);
    const whip = Math.sin(sp * Math.PI * 2);
    const arc = Math.sin(sp * Math.PI);
    const sign = kickRight ? 1 : -1;
    targetBodyPosY = -0.09 * arc;
    targetBodyRotZ = whip * 0.24;
    targetPelvisRotY = whip * 0.42;
    targetTorsoRotX = 0.2 * arc;
    targetTorsoRotY = -whip * 0.48;
    targetTorsoRotZ = -whip * 0.18;
    targetNeckRotX = -0.12 * arc;
    lArmX = -0.45 + whip * 0.55;
    rArmX = -0.45 - whip * 0.55;
    lArmZ = -0.65 - Math.abs(whip) * 0.35;
    rArmZ = 0.65 + Math.abs(whip) * 0.35;
    lElbowX = -0.82;
    rElbowX = -0.82;
    if (kickRight) {
      rLegX = -0.42 * arc;
      rLegZ = whip * 0.52;
      rKneeX = 0.62 * arc + 0.16;
      rAnkleX = 0.22 * arc;
      lLegX = 0.28 * arc;
      lKneeX = 0.46 * arc + 0.1;
    } else {
      lLegX = -0.42 * arc;
      lLegZ = whip * 0.52;
      lKneeX = 0.62 * arc + 0.16;
      lAnkleX = 0.22 * arc;
      rLegX = 0.28 * arc;
      rKneeX = 0.46 * arc + 0.1;
    }
    targetHeadRotY = sign * whip * 0.18;
  } else if (mode === 'duel') {
    // Braced shoulder-to-shoulder physical barge: low center of gravity, tucked arm shield & drive leg
    const dp = THREE.MathUtils.clamp(p.duelProgress ?? 0.5, 0, 1);
    const arc = Math.sin(dp * Math.PI);
    const sign = kickRight ? 1 : -1;
    targetBodyPosY = -0.1 * arc;
    targetBodyRotZ = -sign * 0.26 * arc;
    targetPelvisRotY = sign * 0.28 * arc;
    targetTorsoRotX = 0.28 * arc;
    targetTorsoRotY = -sign * 0.34 * arc;
    targetTorsoRotZ = -sign * 0.16 * arc;
    targetNeckRotX = -0.16 * arc;
    lArmX = -0.65 * arc;
    rArmX = -0.65 * arc;
    lArmZ = sign > 0 ? -0.35 : -0.78;
    rArmZ = sign > 0 ? 0.78 : 0.35;
    lElbowX = -1.25 * arc - 0.2;
    rElbowX = -1.25 * arc - 0.2;
    lLegX = -0.38 * arc;
    rLegX = 0.32 * arc;
    lLegZ = -0.18 * arc;
    rLegZ = 0.18 * arc;
    lKneeX = 0.54 * arc + 0.1;
    rKneeX = 0.48 * arc + 0.1;
    lAnkleX = -0.2 * arc;
    rAnkleX = 0.22 * arc;
    targetHeadRotY = sign * 0.24 * arc;
  } else if (mode === 'tackle') {
    const tp = THREE.MathUtils.clamp(p.tackleProgress ?? 0.5, 0, 1);
    const slideArc = Math.sin(tp * Math.PI);
    const sign = kickRight ? 1 : -1;
    targetBodyRotX = -0.94 * slideArc;
    targetBodyPosY = -0.34 * slideArc;
    targetPelvisRotY = -sign * 0.2 * slideArc;
    targetTorsoRotX = 0.24 * slideArc;
    targetTorsoRotY = sign * 0.28 * slideArc;
    targetNeckRotX = 0.32 * slideArc;
    if (kickRight) {
      rLegX = -1.25 * slideArc;
      rKneeX = 0.14;
      rAnkleX = 0.45 * slideArc;
      lLegX = 0.35 * slideArc;
      lKneeX = 1.45 * slideArc;
      lAnkleX = 0.38 * slideArc;
      lArmX = 0.45 * slideArc;
      lArmZ = -0.72 * slideArc;
      rArmX = -0.85 * slideArc;
      rArmZ = 0.52 * slideArc;
    } else {
      lLegX = -1.25 * slideArc;
      lKneeX = 0.14;
      lAnkleX = 0.45 * slideArc;
      rLegX = 0.35 * slideArc;
      rKneeX = 1.45 * slideArc;
      rAnkleX = 0.38 * slideArc;
      rArmX = 0.45 * slideArc;
      rArmZ = 0.72 * slideArc;
      lArmX = -0.85 * slideArc;
      lArmZ = -0.52 * slideArc;
    }
    lElbowX = -0.4;
    rElbowX = -0.4;
    lWristX = -0.22 * slideArc;
    rWristX = -0.22 * slideArc;
  } else if (mode === 'celebrate') {
    const cStyle = p.celebrationStyle ?? 'fist_pump';
    if (cStyle === 'passinho_jamal') {
      // Passinho do Jamal (Brega Funk / Viral BR): bouncy quick step + hip twist + rhythmic elbow pump & wrist snap
      const beat = elapsed * 8.4;
      const step = Math.sin(beat);
      const bounce = Math.abs(Math.cos(beat));
      const hipSnap = Math.sin(beat * 0.5);
      targetBodyPosY = bounce * 0.11;
      targetBodyRotZ = hipSnap * 0.14;
      targetPelvisRotY = -hipSnap * 0.34;
      targetPelvisRotZ = hipSnap * 0.18;
      targetTorsoRotX = 0.1 + bounce * 0.07;
      targetTorsoRotY = hipSnap * 0.42;
      targetTorsoRotZ = -hipSnap * 0.14;
      targetNeckRotY = -hipSnap * 0.14;
      lArmX = -1.25 + step * 0.52;
      rArmX = -1.25 - step * 0.52;
      lArmZ = -0.52 + hipSnap * 0.22;
      rArmZ = 0.52 + hipSnap * 0.22;
      lElbowX = -1.55 + Math.cos(beat) * 0.35;
      rElbowX = -1.55 - Math.cos(beat) * 0.35;
      lElbowZ = 0.28 + step * 0.14;
      rElbowZ = -0.28 + step * 0.14;
      lWristX = -0.26 + Math.sin(beat * 2) * 0.28;
      rWristX = -0.26 - Math.sin(beat * 2) * 0.28;
      lWristZ = hipSnap * 0.32;
      rWristZ = hipSnap * 0.32;
      lLegX = step * 0.44 - 0.12;
      rLegX = -step * 0.44 - 0.12;
      lLegZ = -0.18 + Math.max(0, step) * 0.18;
      rLegZ = 0.18 - Math.max(0, -step) * 0.18;
      lKneeX = 0.32 + Math.max(0, -step) * 0.65;
      rKneeX = 0.32 + Math.max(0, step) * 0.65;
      lAnkleX = Math.max(0, -step) * 0.38 - Math.max(0, step) * 0.22;
      rAnkleX = Math.max(0, step) * 0.38 - Math.max(0, -step) * 0.22;
      targetHeadRotY = -hipSnap * 0.24;
      targetHeadRotX = Math.sin(beat * 2) * 0.08;
    } else if (cStyle === 'griddy') {
      // The Griddy: brisk heel-steps + alternating arm swing + dual hand "glasses" near eyes
      const beat = elapsed * 7.6;
      const step = Math.sin(beat);
      const hop = Math.abs(Math.sin(beat));
      const glassesPhase = Math.sin(elapsed * 2.2) > 0;
      targetBodyPosY = hop * 0.14;
      targetPelvisRotY = -step * 0.16;
      targetTorsoRotX = 0.16;
      targetTorsoRotY = step * 0.18;
      lLegX = step * 0.56;
      rLegX = -step * 0.56;
      lKneeX = 0.28 + Math.max(0, -step) * 0.52;
      rKneeX = 0.28 + Math.max(0, step) * 0.52;
      lAnkleX = -Math.max(0, step) * 0.35 + Math.max(0, -step) * 0.28;
      rAnkleX = -Math.max(0, -step) * 0.35 + Math.max(0, step) * 0.28;
      if (glassesPhase) {
        lArmX = -1.78;
        rArmX = -1.78;
        lArmZ = -0.25;
        rArmZ = 0.25;
        lElbowX = -1.55;
        rElbowX = -1.55;
        lElbowZ = 0.26;
        rElbowZ = -0.26;
        lWristZ = -0.45;
        rWristZ = 0.45;
      } else {
        lArmX = step * 0.95 - 0.25;
        rArmX = -step * 0.95 - 0.25;
        lArmZ = -0.32;
        rArmZ = 0.32;
        lElbowX = -0.92;
        rElbowX = -0.92;
        lWristX = -0.22;
        rWristX = -0.22;
      }
      targetHeadRotX = -0.1;
      targetHeadRotY = step * 0.14;
    } else if (cStyle === 'paqueta_dance') {
      // Dancinha do Paquetá: groovy samba bounce + flowing hand waves + shoulder tilt
      const beat = elapsed * 6.8;
      const sway = Math.sin(beat);
      const bounce = Math.abs(Math.sin(beat * 1.5));
      targetBodyPosY = bounce * 0.09;
      targetBodyRotZ = sway * 0.13;
      targetPelvisRotY = -sway * 0.26;
      targetPelvisRotZ = sway * 0.14;
      targetTorsoRotY = sway * 0.34;
      lArmX = -1.1 + Math.cos(beat) * 0.42;
      rArmX = -1.1 - Math.cos(beat) * 0.42;
      lArmZ = -0.68 + sway * 0.26;
      rArmZ = 0.68 + sway * 0.26;
      lElbowX = -1.18 + sway * 0.3;
      rElbowX = -1.18 - sway * 0.3;
      lWristX = Math.sin(beat * 2) * 0.32;
      rWristX = -Math.sin(beat * 2) * 0.32;
      lWristZ = sway * 0.34;
      rWristZ = sway * 0.34;
      lLegX = sway * 0.32;
      rLegX = -sway * 0.32;
      lKneeX = 0.28 + Math.max(0, sway) * 0.36;
      rKneeX = 0.28 + Math.max(0, -sway) * 0.36;
      lAnkleX = Math.max(0, sway) * 0.25;
      rAnkleX = Math.max(0, -sway) * 0.25;
      targetHeadRotY = -sway * 0.18;
    } else if (cStyle === 'baila_vini') {
      // Baila Vini Jr.: Samba quick-step footwork, expressive hip + open joyful hands
      const beat = elapsed * 8.0;
      const s = Math.sin(beat);
      const c = Math.cos(beat);
      targetBodyPosY = Math.abs(c) * 0.11;
      targetPelvisRotY = -s * 0.3;
      targetPelvisRotZ = c * 0.15;
      targetTorsoRotY = s * 0.38;
      targetTorsoRotZ = c * 0.16;
      lArmX = -0.85 + s * 0.38;
      rArmX = -0.85 - s * 0.38;
      lArmZ = -0.92;
      rArmZ = 0.92;
      lElbowX = -0.85 + c * 0.24;
      rElbowX = -0.85 - c * 0.24;
      lWristZ = -0.35 + c * 0.28;
      rWristZ = 0.35 - c * 0.28;
      lLegX = s * 0.48;
      rLegX = -s * 0.48;
      lKneeX = 0.22 + Math.max(0, -s) * 0.62;
      rKneeX = 0.22 + Math.max(0, s) * 0.62;
      lAnkleX = Math.max(0, -s) * 0.36;
      rAnkleX = Math.max(0, s) * 0.36;
      targetHeadRotY = s * 0.22;
      targetHeadRotX = -0.08;
    } else if (cStyle === 'cold_palmer') {
      // Ice Cold (Cole Palmer): crossed arms rubbing opposite shoulders ("brrr")
      const shiver = Math.sin(elapsed * 9.5) * 0.08;
      targetBodyPosY = -0.02;
      targetTorsoRotY = Math.sin(elapsed * 2.1) * 0.14;
      lArmX = -1.05 + shiver;
      rArmX = -1.05 - shiver;
      lArmZ = 0.56;
      rArmZ = -0.56;
      lElbowX = -1.55;
      rElbowX = -1.55;
      lElbowZ = 0.22;
      rElbowZ = -0.22;
      lWristX = -0.24;
      rWristX = -0.24;
      lLegZ = -0.14;
      rLegZ = 0.14;
      lKneeX = 0.08;
      rKneeX = 0.08;
      targetHeadRotX = -0.08;
      targetHeadRotY = Math.sin(elapsed * 1.4) * 0.16;
    } else if (cStyle === 'gabigol_flex') {
      // Muque do Artilheiro (Gabigol): wide power stance + double bicep flex
      const flexPulse = Math.sin(elapsed * 5.0) * 0.08;
      targetBodyPosY = -0.05;
      targetTorsoRotX = -0.12;
      lArmX = -1.42;
      rArmX = -1.42;
      lArmZ = -1.35;
      rArmZ = 1.35;
      lElbowX = -1.78 + flexPulse;
      rElbowX = -1.78 + flexPulse;
      lWristX = -0.35;
      rWristX = -0.35;
      lLegZ = -0.26;
      rLegZ = 0.26;
      lKneeX = 0.18;
      rKneeX = 0.18;
      lAnkleZ = 0.14;
      rAnkleZ = -0.14;
      targetHeadRotX = -0.18;
    } else if (cStyle === 'pigeon_dance') {
      // Dança do Pombo (Richarlison): pecking head forward/back + tucked wing elbows + strut
      const peck = Math.sin(elapsed * 8.8);
      const step = Math.sin(elapsed * 6.4);
      targetBodyPosY = Math.abs(step) * 0.08;
      targetPelvisRotY = -step * 0.18;
      targetTorsoRotX = 0.18 + peck * 0.08;
      targetNeckRotX = peck * 0.24;
      lArmX = -0.45;
      rArmX = -0.45;
      lArmZ = -0.95 + Math.cos(elapsed * 8.8) * 0.24;
      rArmZ = 0.95 - Math.cos(elapsed * 8.8) * 0.24;
      lElbowX = -1.55;
      rElbowX = -1.55;
      lWristZ = -0.42;
      rWristZ = 0.42;
      lLegX = step * 0.36;
      rLegX = -step * 0.36;
      lKneeX = 0.22 + Math.max(0, step) * 0.38;
      rKneeX = 0.22 + Math.max(0, -step) * 0.38;
      lAnkleX = Math.max(0, step) * 0.28;
      rAnkleX = Math.max(0, -step) * 0.28;
      targetHeadRotX = peck * 0.38;
    } else if (cStyle === 'mbappe_arms') {
      // Braços Cruzados (Mbappé): confident chest-out pose with folded arms
      const step = Math.sin(elapsed * 2.2) * 0.05;
      targetBodyPosY = 0;
      targetTorsoRotX = -0.1;
      targetTorsoRotY = Math.sin(elapsed * 1.4) * 0.14;
      lArmX = -0.92;
      rArmX = -0.92;
      lArmZ = 0.58;
      rArmZ = -0.58;
      lElbowX = -1.52;
      rElbowX = -1.52;
      lElbowZ = 0.2;
      rElbowZ = -0.2;
      lLegZ = -0.16;
      rLegZ = 0.16;
      lLegX = step;
      rLegX = -step;
      targetHeadRotX = -0.14;
    } else if (cStyle === 'knee_slide') {
      targetBodyPosY = -0.32;
      targetBodyRotX = 0.24;
      targetTorsoRotX = -0.18;
      targetNeckRotX = -0.15;
      lLegX = -0.75;
      rLegX = -0.75;
      lKneeX = 1.65;
      rKneeX = 1.65;
      lAnkleX = 0.52;
      rAnkleX = 0.52;
      lArmX = -1.75;
      rArmX = -1.75;
      lArmZ = -0.85;
      rArmZ = 0.85;
      lElbowX = -0.35;
      rElbowX = -0.35;
      lWristX = -0.2;
      rWristX = -0.2;
      targetHeadRotX = -0.25;
    } else if (cStyle === 'siuuu') {
      const hop = Math.abs(Math.sin(elapsed * 4.2));
      targetBodyPosY = hop * 0.24;
      targetTorsoRotX = -0.14;
      lArmX = -0.45;
      rArmX = -0.45;
      lArmZ = -1.25;
      rArmZ = 1.25;
      lElbowX = -0.15;
      rElbowX = -0.15;
      lWristX = -0.15;
      rWristX = -0.15;
      lLegZ = -0.22;
      rLegZ = 0.22;
      lAnkleX = hop * 0.28;
      rAnkleX = hop * 0.28;
      targetHeadRotX = -0.2;
    } else if (cStyle === 'motorbike') {
      const rev = Math.sin(elapsed * 14) * 0.16;
      targetBodyPosY = -0.16;
      targetBodyRotX = 0.28;
      targetTorsoRotX = 0.22;
      lArmX = -1.25;
      rArmX = -1.25 + rev;
      lArmZ = -0.38;
      rArmZ = 0.38;
      lElbowX = -0.55;
      rElbowX = -0.55;
      rWristX = rev * 1.4;
      lLegX = -0.52;
      rLegX = -0.42;
      lKneeX = 0.92;
      rKneeX = 0.86;
      targetHeadRotX = -0.15;
    } else if (cStyle === 'balance') {
      const sway = Math.sin(elapsed * 3.5) * 0.12;
      targetBodyRotZ = sway;
      targetPelvisRotZ = -sway * 0.6;
      targetTorsoRotX = 0.12;
      lArmX = -0.15;
      rArmX = -0.15;
      lArmZ = -1.42;
      rArmZ = 1.42;
      lElbowX = -0.12;
      rElbowX = -0.12;
      lLegX = 0.48;
      lKneeX = 0.72;
      lAnkleX = 0.35;
      rKneeX = 0.14;
    } else if (cStyle === 'jump_dance') {
      const bounce = Math.abs(Math.sin(elapsed * 5.8));
      targetBodyPosY = bounce * 0.26;
      targetTorsoRotX = -0.18;
      lArmX = -1.35;
      rArmX = -1.35;
      lArmZ = -1.15;
      rArmZ = 1.15;
      lElbowX = -0.18;
      rElbowX = -0.18;
      lLegZ = -0.18;
      rLegZ = 0.18;
      lAnkleX = bounce * 0.32;
      rAnkleX = bounce * 0.32;
      targetHeadRotX = -0.22;
    } else if (cStyle === 'predator') {
      targetBodyPosY = -0.18;
      targetTorsoRotX = 0.24;
      targetNeckRotX = -0.18;
      lArmX = -1.05;
      rArmX = -1.05;
      lArmZ = 0.25;
      rArmZ = -0.25;
      lElbowX = -1.35;
      rElbowX = -1.35;
      lWristX = -0.35;
      rWristX = -0.35;
      lLegX = -0.45;
      rLegX = -0.45;
      lKneeX = 0.78;
      rKneeX = 0.78;
      lAnkleX = -0.22;
      rAnkleX = -0.22;
      targetHeadRotX = -0.28;
    } else if (cStyle === 'nap') {
      targetBodyPosY = -0.08;
      targetBodyRotZ = 0.18;
      lArmX = -1.65;
      rArmX = -1.65;
      lArmZ = 0.35;
      rArmZ = -0.35;
      lElbowX = -1.45;
      rElbowX = -1.45;
      lWristX = -0.28;
      rWristX = -0.28;
      targetHeadRotX = 0.12;
      targetHeadRotY = -0.22;
    } else if (cStyle === 'shhh') {
      const jog = Math.sin(elapsed * 7.5);
      targetTorsoRotY = Math.sin(elapsed * 2.5) * 0.2;
      rArmX = -1.95;
      rArmZ = -0.22;
      rElbowX = -1.55;
      rElbowZ = -0.28;
      rWristX = -0.35;
      lArmX = jog * 0.35;
      lArmZ = -0.28;
      lElbowX = -0.6;
      lLegX = jog * 0.25;
      rLegX = -jog * 0.25;
    } else {
      const pump = Math.sin(elapsed * 9.5);
      const hop = Math.abs(Math.sin(elapsed * 5.2));
      targetBodyPosY = hop * 0.16;
      targetTorsoRotX = -0.08;
      targetTorsoRotY = Math.sin(elapsed * 4.5) * 0.18;
      lArmX = -2.45 + pump * 0.28;
      rArmX = -2.45 - pump * 0.28;
      lArmZ = -0.45;
      rArmZ = 0.45;
      lElbowX = -0.48 + pump * 0.15;
      rElbowX = -0.48 - pump * 0.15;
      lWristX = -0.25;
      rWristX = -0.25;
      lKneeX = hop * 0.35;
      rKneeX = hop * 0.2;
      lAnkleX = hop * 0.25;
      rAnkleX = hop * 0.25;
      targetHeadRotX = -0.15;
    }
  } else if (mode === 'bench_cheer') {
    const hop = Math.abs(Math.sin(elapsed * 6.4));
    const wave = Math.sin(elapsed * 10.5);
    targetBodyPosY = hop * 0.2;
    targetTorsoRotX = -0.1;
    lArmX = -2.35 + wave * 0.32;
    rArmX = -2.35 - wave * 0.32;
    lArmZ = -0.35;
    rArmZ = 0.35;
    lElbowX = -0.35;
    rElbowX = -0.35;
    lKneeX = hop * 0.28;
    rKneeX = hop * 0.22;
    lAnkleX = hop * 0.22;
    rAnkleX = hop * 0.22;
  } else if (mode === 'coach_angry') {
    const wave = Math.sin(elapsed * 8.5);
    targetTorsoRotX = 0.14;
    targetTorsoRotY = Math.sin(elapsed * 4.2) * 0.35;
    targetNeckRotX = -0.08;
    lArmX = -1.45 + wave * 0.45;
    rArmX = -1.55 - wave * 0.45;
    lArmZ = -0.42;
    rArmZ = 0.42;
    lElbowX = -0.65;
    rElbowX = -0.65;
    lWristX = -0.2 + wave * 0.25;
    rWristX = -0.2 - wave * 0.25;
    targetHeadRotX = -0.12;
  } else if (mode === 'coach_calm') {
    const pressDown = Math.sin(elapsed * 4.2) * 0.22;
    targetTorsoRotX = 0.06;
    lArmX = -0.95 + pressDown;
    rArmX = -0.95 + pressDown;
    lArmZ = -0.28;
    rArmZ = 0.28;
    lElbowX = -0.75;
    rElbowX = -0.75;
    lWristX = 0.22 - pressDown * 0.4;
    rWristX = 0.22 - pressDown * 0.4;
  } else if (mode === 'coach_sideline') {
    const sStyle = p.sidelineStyle ?? 'motivador';
    const pulse = Math.sin(elapsed * 2.6);
    const wave = Math.sin(elapsed * 5.2);
    lArmX = -0.58;
    lArmZ = -0.18;
    lElbowX = -1.15;
    if (sStyle === 'motivador') {
      rArmX = -0.95 + wave * 0.48;
      rArmZ = 0.32;
      rElbowX = -0.85 + Math.cos(elapsed * 5.2) * 0.25;
      rWristZ = wave * 0.22;
      targetTorsoRotY = pulse * 0.24;
      targetHeadRotY = pulse * 0.22;
    } else if (sStyle === 'pressao_total') {
      lArmX = -0.75 + wave * 0.22;
      lElbowX = -0.95;
      rArmX = -1.15 - wave * 0.42;
      rArmZ = 0.4;
      rElbowX = -0.7;
      targetTorsoRotX = 0.1;
      targetTorsoRotY = Math.sin(elapsed * 3.8) * 0.32;
    } else if (sStyle === 'estrategista') {
      rArmX = -0.72 + pulse * 0.18;
      rArmZ = 0.14;
      rElbowX = -1.05;
      targetHeadRotX = 0.12 + pulse * 0.05;
      targetTorsoRotY = Math.sin(elapsed * 1.4) * 0.18;
    } else {
      rArmX = -0.42 + pulse * 0.15;
      rArmZ = 0.22;
      rElbowX = -0.82;
      targetTorsoRotY = pulse * 0.12;
    }
    lKneeX = 0.06;
    rKneeX = 0.06;
  } else if (mode === 'kick') {
    const kp = THREE.MathUtils.clamp(p.kickProgress ?? 0.5, 0, 1);
    const sign = kickRight ? 1 : -1;
    let kickHipX = 0;
    let kickKneeX = 0.2;
    let kickHipZ = 0;
    let kickAnkleX = 0.2;
    let kickAnkleZ = 0;
    let plantKneeX = 0.35;

    if (kp < 0.34) {
      const t = kp / 0.34;
      kickHipX = THREE.MathUtils.lerp(0.15, 0.85, t);
      kickKneeX = THREE.MathUtils.lerp(0.3, 1.32, t);
      kickAnkleX = THREE.MathUtils.lerp(0.12, 0.42, t);
      targetPelvisRotY = sign * 0.24 * t;
      targetTorsoRotY = sign * -0.35 * t;
      targetTorsoRotX = -0.06 * t;
      targetNeckRotX = 0.14 * t;
    } else if (kp < 0.72) {
      const t = (kp - 0.34) / 0.38;
      kickHipX = THREE.MathUtils.lerp(0.85, -1.28, t);
      kickKneeX = THREE.MathUtils.lerp(1.32, 0.08, t);
      kickAnkleX = THREE.MathUtils.lerp(0.42, 0.56, t);
      targetPelvisRotY = sign * THREE.MathUtils.lerp(0.24, -0.26, t);
      targetTorsoRotY = sign * THREE.MathUtils.lerp(-0.35, 0.38, t);
      targetTorsoRotX = shootStyle === 'bomba' ? 0.18 * t : 0.08 * t;
      targetNeckRotX = -targetTorsoRotX * 0.55;
      if (shootStyle === 'trivela') {
        kickHipZ = sign * 0.28 * t;
        kickAnkleZ = sign * 0.28 * t;
        targetTorsoRotZ = -sign * 0.22 * t;
      } else if (shootStyle === 'colocado') {
        kickHipZ = sign * -0.18 * t;
        kickAnkleZ = -sign * 0.32 * t;
        targetTorsoRotZ = -sign * 0.18 * t;
      }
    } else {
      const t = (kp - 0.72) / 0.28;
      kickHipX = THREE.MathUtils.lerp(-1.28, -0.35, t);
      kickKneeX = THREE.MathUtils.lerp(0.08, 0.4, t);
      kickAnkleX = THREE.MathUtils.lerp(0.56, 0.12, t);
      targetPelvisRotY = sign * THREE.MathUtils.lerp(-0.26, 0, t);
      targetTorsoRotY = sign * THREE.MathUtils.lerp(0.38, 0, t);
      plantKneeX = THREE.MathUtils.lerp(0.35, 0.12, t);
    }

    if (kickRight) {
      rLegX = kickHipX;
      rKneeX = kickKneeX;
      rLegZ = kickHipZ;
      rAnkleX = kickAnkleX;
      rAnkleZ = kickAnkleZ;
      lLegX = 0.18;
      lKneeX = plantKneeX;
      lAnkleX = -0.14;
      lArmX = -0.65;
      lArmZ = -0.78;
      lElbowX = -0.45;
      lElbowZ = 0.16;
      rArmX = 0.45;
      rArmZ = 0.24;
      rElbowX = -0.65;
      rWristZ = 0.18;
    } else {
      lLegX = kickHipX;
      lKneeX = kickKneeX;
      lLegZ = kickHipZ;
      lAnkleX = kickAnkleX;
      lAnkleZ = kickAnkleZ;
      rLegX = 0.18;
      rKneeX = plantKneeX;
      rAnkleX = -0.14;
      rArmX = -0.65;
      rArmZ = 0.78;
      rElbowX = -0.45;
      rElbowZ = -0.16;
      lArmX = 0.45;
      lArmZ = -0.24;
      lElbowX = -0.65;
      lWristZ = -0.18;
    }
  } else if (mode === 'run' && speed > 0.35) {
    const strideAmp =
      runStyle === 'potente'
        ? Math.min(0.95, speed * 0.095)
        : runStyle === 'agil'
        ? Math.min(0.76, speed * 0.075)
        : Math.min(0.88, speed * 0.088);
    const armAmp = runStyle === 'explosivo' ? 1.02 : runStyle === 'elegante' ? 0.72 : 0.88;
    const s = Math.sin(gaitPhase);
    const c = Math.cos(gaitPhase);
    const speedFactor = THREE.MathUtils.clamp(speed / 9.0, 0.25, 1.0);

    lLegX = s * strideAmp;
    rLegX = -s * strideAmp;
    lKneeX = 0.16 + Math.max(0, -s * 0.85 + c * 0.35) * Math.min(1.15, speed * 0.11);
    rKneeX = 0.16 + Math.max(0, s * 0.85 - c * 0.35) * Math.min(1.15, speed * 0.11);
    // Natural ankle plantarflexion at toe-off (+s) and dorsiflexion before heel-strike (-s)
    lAnkleX = (-s * 0.34 + c * 0.12) * speedFactor;
    rAnkleX = (s * 0.34 - c * 0.12) * speedFactor;

    lArmX = -s * strideAmp * armAmp;
    rArmX = s * strideAmp * armAmp;
    lArmZ = runStyle === 'agil' ? -0.28 : -0.18;
    rArmZ = runStyle === 'agil' ? 0.28 : 0.18;
    const elbowBase = runStyle === 'elegante' ? -0.68 : -1.05;
    lElbowX = elbowBase - Math.max(0, -s) * 0.35;
    rElbowX = elbowBase - Math.max(0, s) * 0.35;
    lElbowZ = 0.14 + Math.max(0, -s) * 0.16;
    rElbowZ = -0.14 - Math.max(0, s) * 0.16;
    lWristX = -0.1 + s * 0.14 * speedFactor;
    rWristX = -0.1 - s * 0.14 * speedFactor;

    const lean = THREE.MathUtils.clamp(p.turnLean ?? 0, -0.34, 0.34);
    const offBal = THREE.MathUtils.clamp(p.offBalanceAmount ?? 0, -1, 1);
    const offBalMag = Math.abs(offBal);
    if (offBalMag > 0.05) {
      lArmZ -= offBalMag * 0.45;
      rArmZ += offBalMag * 0.45;
      lArmX -= offBal * 0.35;
      rArmX += offBal * 0.35;
    }
    targetBodyRotZ = lean + offBal * 0.22;
    targetPelvisRotY = -s * 0.14 * speedFactor - offBal * 0.14;
    targetPelvisRotZ = s * 0.045 * speedFactor + lean * 0.22;
    targetTorsoRotZ = lean * 0.45 - offBal * 0.16;
    targetTorsoRotX =
      (runStyle === 'elegante'
        ? Math.min(0.11, speed * 0.011)
        : runStyle === 'explosivo'
        ? Math.min(0.24, speed * 0.022)
        : Math.min(0.18, speed * 0.017)) + offBalMag * 0.1;
    targetTorsoRotY = s * 0.12 * speedFactor + offBal * 0.24;
    // Cervical pitch stabilization keeps head balanced looking up-pitch during sprints
    targetNeckRotX = -targetTorsoRotX * 0.55;
    targetBodyPosY = Math.abs(c) * 0.045 - Math.abs(lean) * 0.12 - offBalMag * 0.06;
  } else if (mode === 'seated_plane' || mode === 'seated_bus') {
    const isBus = mode === 'seated_bus';
    const sway = isBus ? Math.sin(elapsed * 5.4) * 0.025 : Math.sin(elapsed * 1.4) * 0.012;
    const bounce = isBus ? Math.sin(elapsed * 9.2) * 0.01 : 0;
    const glance = Math.sin(elapsed * 0.65);
    targetBodyPosY = -0.36 + bounce;
    targetBodyRotZ = sway;
    targetTorsoRotX = -0.08;
    targetTorsoRotY = glance * 0.08;
    targetNeckRotY = glance * 0.12;
    targetHeadRotY = glance * 0.26;
    targetHeadRotX = Math.sin(elapsed * 0.9) * 0.06;
    lArmX = -0.38;
    rArmX = -0.38;
    lArmZ = -0.14;
    rArmZ = 0.14;
    lElbowX = -1.08;
    rElbowX = -1.08;
    lLegX = -1.46;
    rLegX = -1.46;
    lKneeX = 1.48;
    rKneeX = 1.48;
  } else if (mode === 'tunnel_walk') {
    const s = Math.sin(gaitPhase);
    const c = Math.cos(gaitPhase);
    lLegX = s * 0.42;
    rLegX = -s * 0.42;
    lKneeX = 0.12 + Math.max(0, -s) * 0.42;
    rKneeX = 0.12 + Math.max(0, s) * 0.42;
    lAnkleX = -s * 0.18;
    rAnkleX = s * 0.18;
    lArmX = -s * 0.32;
    rArmX = s * 0.32;
    lArmZ = -0.14;
    rArmZ = 0.14;
    lElbowX = -0.36;
    rElbowX = -0.36;
    targetPelvisRotY = -s * 0.06;
    targetTorsoRotY = s * 0.06;
    targetBodyPosY = Math.abs(c) * 0.022;
    targetHeadRotY = Math.sin(elapsed * 0.8) * 0.1;
  } else if (mode === 'locker_listen') {
    const nod = Math.sin(elapsed * 2.2);
    targetBodyPosY = -0.34;
    targetTorsoRotX = 0.14;
    lArmX = -0.45;
    rArmX = -0.45;
    lArmZ = -0.18;
    rArmZ = 0.18;
    lElbowX = -1.12;
    rElbowX = -1.12;
    lLegX = -1.45;
    rLegX = -1.45;
    lLegZ = -0.09;
    rLegZ = 0.09;
    lKneeX = 1.46;
    rKneeX = 1.46;
    targetHeadRotX = 0.04 + nod * 0.05;
    targetHeadRotY = Math.sin(elapsed * 0.7) * 0.16;
  } else if (mode === 'locker_drink') {
    const sip = Math.max(0, Math.sin(elapsed * 1.1));
    targetBodyPosY = -0.34;
    targetTorsoRotX = 0.06;
    lArmX = -0.42;
    lArmZ = -0.18;
    lElbowX = -1.05;
    rArmX = -0.55 - sip * 0.85;
    rArmZ = 0.14 - sip * 0.12;
    rElbowX = -0.95 - sip * 0.75;
    rWristX = -sip * 0.35;
    lLegX = -1.45;
    rLegX = -1.45;
    lKneeX = 1.46;
    rKneeX = 1.46;
    targetHeadRotX = -sip * 0.18;
  } else if (mode === 'locker_celebrate') {
    const hop = Math.abs(Math.sin(elapsed * 4.8));
    const wave = Math.sin(elapsed * 8.4);
    targetBodyPosY = hop * 0.18;
    targetTorsoRotX = -0.08;
    targetTorsoRotY = Math.sin(elapsed * 3.2) * 0.2;
    lArmX = -2.35 + wave * 0.25;
    rArmX = -2.35 - wave * 0.25;
    lArmZ = -0.42;
    rArmZ = 0.42;
    lElbowX = -0.45;
    rElbowX = -0.45;
    lKneeX = hop * 0.25;
    rKneeX = hop * 0.15;
    targetHeadRotX = -0.14;
  } else if (mode === 'trophy_lift') {
    // Authentic captain trophy lift: brief anticipation crouch -> arms thrusting cup high overhead -> triumphant shake!
    const prog = p.trophyLiftProgress ?? 0.5;
    const isAnticipating = prog < 0.24;
    if (isAnticipating) {
      const crouch = Math.sin((prog / 0.24) * Math.PI * 0.5);
      targetBodyPosY = -0.14 * crouch;
      targetTorsoRotX = 0.22 * crouch;
      lLegX = -0.26 * crouch;
      rLegX = -0.26 * crouch;
      lKneeX = 0.52 * crouch;
      rKneeX = 0.52 * crouch;
      // Reaching down/forward toward trophy handles
      lArmX = -0.95 * crouch - 0.35;
      rArmX = -0.95 * crouch - 0.35;
      lArmZ = -0.18;
      rArmZ = 0.18;
      lElbowX = -0.55;
      rElbowX = -0.55;
      targetHeadRotX = 0.16 * crouch;
    } else {
      const rise = Math.min(1, (prog - 0.24) / 0.2);
      const liftEase = 1 - Math.pow(1 - rise, 3);
      const pump = Math.sin(elapsed * 8.2) * 0.08 * liftEase;
      const bounce = Math.abs(Math.sin(elapsed * 5.2)) * 0.16 * liftEase;
      targetBodyPosY = bounce;
      targetTorsoRotX = -0.14 * liftEase + pump * 0.5;
      targetTorsoRotY = Math.sin(elapsed * 2.1) * 0.18 * liftEase;
      // Both arms extended skyward, angled slightly inward holding cup handles
      lArmX = -2.85 * liftEase - 0.25 + pump;
      rArmX = -2.85 * liftEase - 0.25 + pump;
      lArmZ = -0.18 - 0.06 * liftEase;
      rArmZ = 0.18 + 0.06 * liftEase;
      lElbowX = -0.22 + (1 - liftEase) * -0.45;
      rElbowX = -0.22 + (1 - liftEase) * -0.45;
      lLegX = -0.08 * liftEase;
      rLegX = 0.08 * liftEase;
      lKneeX = 0.14 * liftEase + bounce * 0.6;
      rKneeX = 0.14 * liftEase + bounce * 0.6;
      targetHeadRotX = -0.34 * liftEase;
    }
  } else if (mode === 'trophy_cheer') {
    // Gathered teammates erupting in unison around the captain lifting the cup
    const prog = p.trophyLiftProgress ?? 0.5;
    const isBuilding = prog < 0.24;
    if (isBuilding) {
      const sway = Math.sin(elapsed * 5.5);
      targetBodyPosY = Math.abs(sway) * 0.05;
      targetTorsoRotX = 0.14;
      lArmX = -0.75;
      rArmX = -0.75;
      lArmZ = -0.32;
      rArmZ = 0.32;
      lElbowX = -0.85 + Math.abs(sway) * 0.25;
      rElbowX = -0.85 + Math.abs(sway) * 0.25;
      lKneeX = 0.22;
      rKneeX = 0.22;
      targetHeadRotX = -0.1;
    } else {
      const hop = Math.abs(Math.sin(elapsed * 6.8));
      const pump = Math.sin(elapsed * 9.5);
      targetBodyPosY = hop * 0.28;
      targetTorsoRotX = -0.12 + pump * 0.06;
      targetTorsoRotY = Math.sin(elapsed * 3.8) * 0.22;
      lArmX = -2.55 + pump * 0.32;
      rArmX = -2.55 - pump * 0.32;
      lArmZ = -0.45;
      rArmZ = 0.45;
      lElbowX = -0.38;
      rElbowX = -0.38;
      lLegX = hop * -0.18;
      rLegX = hop * -0.18;
      lKneeX = hop * 0.42;
      rKneeX = hop * 0.42;
      targetHeadRotX = -0.22;
    }
  } else if (mode === 'locker_disappointed') {
    const sigh = Math.sin(elapsed * 1.6);
    targetBodyPosY = -0.35;
    targetTorsoRotX = 0.34 + sigh * 0.02;
    lArmX = -0.68;
    rArmX = -0.68;
    lArmZ = -0.16;
    rArmZ = 0.16;
    lElbowX = -1.28;
    rElbowX = -1.28;
    lLegX = -1.45;
    rLegX = -1.45;
    lLegZ = -0.12;
    rLegZ = 0.12;
    lKneeX = 1.48;
    rKneeX = 1.48;
    targetHeadRotX = 0.36;
    targetHeadRotY = Math.sin(elapsed * 0.55) * 0.14;
  } else if (mode === 'coach_tactics') {
    const gesture = Math.sin(elapsed * 4.4);
    targetTorsoRotX = 0.08;
    targetTorsoRotY = Math.sin(elapsed * 1.7) * 0.28;
    lArmX = -0.68;
    lArmZ = -0.18;
    lElbowX = -1.15;
    rArmX = -1.25 + gesture * 0.38;
    rArmZ = 0.26;
    rElbowX = -0.65 + Math.cos(elapsed * 4.4) * 0.22;
    rWristZ = gesture * 0.2;
    targetHeadRotY = Math.sin(elapsed * 1.9) * 0.24;
    lKneeX = 0.06;
    rKneeX = 0.06;
  } else {
    const breath = Math.sin(elapsed * 2.4);
    const weightShift = Math.sin(elapsed * 0.85) * 0.035;
    targetPelvisRotZ = weightShift;
    targetTorsoRotX = 0.04 + breath * 0.015;
    targetTorsoRotZ = -weightShift * 0.6;
    targetNeckRotX = -0.04;
    lArmX = -0.12 + breath * 0.03;
    rArmX = -0.12 - breath * 0.03;
    lArmZ = -0.18;
    rArmZ = 0.18;
    lElbowX = -0.42;
    rElbowX = -0.42;
    lElbowZ = 0.08;
    rElbowZ = -0.08;
    lKneeX = 0.12;
    rKneeX = 0.12;
    lAnkleX = -0.05;
    rAnkleX = -0.05;
    targetHeadRotY = Math.sin(elapsed * 1.1) * 0.08;
  }

  const dampRate =
    mode === 'kick' || mode === 'trap' || mode === 'skill' || mode === 'duel' || mode === 'tackle'
      ? 24
      : 13;
  rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, targetBodyRotX, dampRate, dt);
  rig.body.rotation.z = THREE.MathUtils.damp(rig.body.rotation.z, targetBodyRotZ, dampRate, dt);
  rig.body.position.y = THREE.MathUtils.damp(rig.body.position.y, targetBodyPosY, dampRate, dt);

  if (rig.pelvisGroup) {
    rig.pelvisGroup.rotation.x = THREE.MathUtils.damp(rig.pelvisGroup.rotation.x, targetPelvisRotX, dampRate, dt);
    rig.pelvisGroup.rotation.y = THREE.MathUtils.damp(rig.pelvisGroup.rotation.y, targetPelvisRotY, dampRate, dt);
    rig.pelvisGroup.rotation.z = THREE.MathUtils.damp(rig.pelvisGroup.rotation.z, targetPelvisRotZ, dampRate, dt);
  }

  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, targetTorsoRotX, dampRate, dt);
  rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, targetTorsoRotY, dampRate, dt);
  rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, targetTorsoRotZ, dampRate, dt);
  if (rig.neckGroup) {
    rig.neckGroup.rotation.x = THREE.MathUtils.damp(rig.neckGroup.rotation.x, targetNeckRotX, dampRate, dt);
    rig.neckGroup.rotation.y = THREE.MathUtils.damp(rig.neckGroup.rotation.y, targetNeckRotY, dampRate, dt);
  }
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadRotX, dampRate, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadRotY, dampRate, dt);

  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmX, dampRate, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmZ, dampRate, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, lElbowX, dampRate, dt);
  rig.leftElbow.rotation.z = THREE.MathUtils.damp(rig.leftElbow.rotation.z, lElbowZ, dampRate, dt);
  if (rig.leftWrist) {
    rig.leftWrist.rotation.x = THREE.MathUtils.damp(rig.leftWrist.rotation.x, lWristX, dampRate, dt);
    rig.leftWrist.rotation.z = THREE.MathUtils.damp(rig.leftWrist.rotation.z, lWristZ, dampRate, dt);
  }

  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmX, dampRate, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmZ, dampRate, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, rElbowX, dampRate, dt);
  rig.rightElbow.rotation.z = THREE.MathUtils.damp(rig.rightElbow.rotation.z, rElbowZ, dampRate, dt);
  if (rig.rightWrist) {
    rig.rightWrist.rotation.x = THREE.MathUtils.damp(rig.rightWrist.rotation.x, rWristX, dampRate, dt);
    rig.rightWrist.rotation.z = THREE.MathUtils.damp(rig.rightWrist.rotation.z, rWristZ, dampRate, dt);
  }

  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, lLegX, dampRate, dt);
  rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, lLegZ, dampRate, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeX, dampRate, dt);
  if (rig.leftAnkle) {
    rig.leftAnkle.rotation.x = THREE.MathUtils.damp(rig.leftAnkle.rotation.x, lAnkleX, dampRate, dt);
    rig.leftAnkle.rotation.z = THREE.MathUtils.damp(rig.leftAnkle.rotation.z, lAnkleZ, dampRate, dt);
  }

  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, rLegX, dampRate, dt);
  rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, rLegZ, dampRate, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeX, dampRate, dt);
  if (rig.rightAnkle) {
    rig.rightAnkle.rotation.x = THREE.MathUtils.damp(rig.rightAnkle.rotation.x, rAnkleX, dampRate, dt);
    rig.rightAnkle.rotation.z = THREE.MathUtils.damp(rig.rightAnkle.rotation.z, rAnkleZ, dampRate, dt);
  }
}

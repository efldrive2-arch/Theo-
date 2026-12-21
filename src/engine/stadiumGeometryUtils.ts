import * as THREE from 'three';
import { StadiumShape } from '../types/football';

/**
 * Resolve the superellipse exponent `p` for `|x/rx|^p + |z/rz|^p = 1`.
 * - p = 2.0 -> pure smooth circular/oval bowl (Maracanã / Allianz Arena)
 * - p = 2.6 -> sleek modern rounded ellipse
 * - p = 4.2 -> rounded-corner hybrid stadium
 * - p = 9.0 -> classic rectangular box stadium
 */
export function resolveStadiumExponent(
  shape?: StadiumShape,
  roundnessOverride?: number
): number {
  const base =
    shape === 'retangular_classico'
      ? 8.5
      : shape === 'misto_cantos_curvos'
      ? 4.0
      : shape === 'eliptico_moderno'
      ? 2.55
      : 2.0; // default: oval_redondo!

  if (typeof roundnessOverride !== 'number' || Number.isNaN(roundnessOverride)) {
    return base;
  }
  const r = THREE.MathUtils.clamp(roundnessOverride, 0, 1);
  // Smooth blend: 1.0 = pure oval (2.0), 0.0 = rectangular (9.5)
  const fromSlider = THREE.MathUtils.lerp(9.5, 2.0, Math.pow(r, 0.72));
  return THREE.MathUtils.lerp(base, fromSlider, 0.85);
}

export function resolveDefaultRoundnessForShape(shape: StadiumShape): number {
  if (shape === 'oval_redondo') return 1.0;
  if (shape === 'eliptico_moderno') return 0.78;
  if (shape === 'misto_cantos_curvos') return 0.45;
  return 0.08;
}

export function sampleSuperellipsePoint(
  angle: number,
  rx: number,
  rz: number,
  exp: number
): { x: number; z: number } {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const p = Math.max(1.8, Math.min(12, exp));
  const power = 2 / p;
  return {
    x: Math.sign(ca) * Math.pow(Math.abs(ca), power) * rx,
    z: Math.sign(sa) * Math.pow(Math.abs(sa), power) * rz,
  };
}

/**
 * Horizontal closed ring following a superellipse curve (faces +Y by default, or flipY for ceiling soffit).
 */
export function createSuperellipseRingGeometry(
  rxIn: number,
  rzIn: number,
  rxOut: number,
  rzOut: number,
  exp: number,
  segments = 72,
  flipNormal = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = u * Math.PI * 2;
    const pIn = sampleSuperellipsePoint(angle, rxIn, rzIn, exp);
    const pOut = sampleSuperellipsePoint(angle, rxOut, rzOut, exp);

    positions.push(pIn.x, 0, pIn.z);
    uvs.push(u, 0);
    positions.push(pOut.x, 0, pOut.z);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (flipNormal) {
      indices.push(a, b, c, b, d, c);
    } else {
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Seamless closed curved vertical wall following a superellipse curve.
 */
export function createSuperellipseWallGeometry(
  rx: number,
  rz: number,
  exp: number,
  height: number,
  yBottom = 0,
  segments = 72,
  doubleSidedNormals: 'out' | 'in' = 'out'
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const yTop = yBottom + height;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = u * Math.PI * 2;
    const p = sampleSuperellipsePoint(angle, rx, rz, exp);

    positions.push(p.x, yBottom, p.z);
    uvs.push(u, 0);
    positions.push(p.x, yTop, p.z);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (doubleSidedNormals === 'out') {
      indices.push(a, b, c, b, d, c);
    } else {
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stepped stadium bowl riser + tread cross-section swept smoothly 360° around a superellipse.
 */
export function createSuperellipseSteppedBowlGeometry(params: {
  rxInner: number;
  rzInner: number;
  stepWidth: number;
  stepHeight: number;
  yStart: number;
  steps: number;
  exp: number;
  segments?: number;
}): THREE.BufferGeometry {
  const { rxInner, rzInner, stepWidth, stepHeight, yStart, steps, exp, segments = 72 } = params;
  // Build cross-section profile points (radialOffset, height)
  const profile: Array<[number, number]> = [];
  for (let s = 0; s < steps; s++) {
    const r0 = s * stepWidth;
    const r1 = (s + 1) * stepWidth;
    const y0 = yStart + s * stepHeight;
    const y1 = y0 + stepHeight;
    profile.push([r0, y0]);
    profile.push([r0, y1]);
    profile.push([r1, y1]);
  }

  const ringCount = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = u * Math.PI * 2;
    for (let j = 0; j < ringCount; j++) {
      const [dr, py] = profile[j];
      const pt = sampleSuperellipsePoint(angle, rxInner + dr, rzInner + dr, exp);
      positions.push(pt.x, py, pt.z);
      uvs.push(u, j / Math.max(1, ringCount - 1));
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = a + 1;
      const c = (i + 1) * ringCount + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

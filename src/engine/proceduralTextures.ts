import * as THREE from 'three';
import {
  FaceArchetypeProfile,
  KitSupplierId,
  LicensedKitMetadata,
} from '../data/licensedKitCatalog';
import { ClubColors, Competition, CustomStadiumConfig, SquadPlayer } from '../types/football';
import { cutoutCrestToCanvas } from '../utils/crestBackgroundCutout';

// Cached async image bitmaps so club crests & player portraits load once per match without CORS canvas tainting
const crestImageCache = new Map<string, HTMLImageElement | null>();
const crestCutoutCanvasCache = new Map<string, HTMLCanvasElement>();
const crestPendingCallbacks = new Map<string, Array<(img: HTMLImageElement) => void>>();
const playerPhotoImageCache = new Map<string, HTMLImageElement | null>();
const playerPhotoCallbacks = new Map<string, Array<(img: HTMLImageElement) => void>>();

let cachedFabricNormalMap: THREE.CanvasTexture | null = null;
let cachedJerseyRoughnessMap: THREE.CanvasTexture | null = null;
let cachedSkinBumpMap: THREE.CanvasTexture | null = null;

function subscribeCachedImage(
  url: string,
  cache: Map<string, HTMLImageElement | null>,
  pending: Map<string, Array<(img: HTMLImageElement) => void>>,
  onReady: (img: HTMLImageElement) => void
) {
  if (!url || typeof Image === 'undefined') return;
  const cached = cache.get(url);
  if (cached) {
    onReady(cached);
    return;
  }
  if (cache.has(url) && cached === null) return;

  const list = pending.get(url);
  if (list) {
    list.push(onReady);
    return;
  }

  pending.set(url, [onReady]);
  const loadImage = (src: string, canRetryExternalProxy: boolean) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.naturalWidth < 16 || img.naturalHeight < 16) {
        cache.set(url, null);
        pending.delete(url);
        return;
      }
      cache.set(url, img);
      const cbs = pending.get(url) ?? [];
      pending.delete(url);
      cbs.forEach((cb) => cb(img));
    };
    img.onerror = () => {
      if (canRetryExternalProxy && /^https?:\/\//i.test(url)) {
        loadImage(`/api/media/crest-external?url=${encodeURIComponent(url)}`, false);
        return;
      }
      cache.set(url, null);
      pending.delete(url);
    };
    img.src = src;
  };
  loadImage(url, true);
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length < 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 175;
}

function drawKitSupplierMark(
  ctx: CanvasRenderingContext2D,
  supplier: KitSupplierId,
  cx: number,
  cy: number,
  scale: number,
  inkColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = inkColor;
  ctx.strokeStyle = inkColor;

  switch (supplier) {
    case 'nike': {
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.quadraticCurveTo(-18, 13, -3, 12);
      ctx.quadraticCurveTo(10, 10, 26, -12);
      ctx.quadraticCurveTo(6, 2, -6, 3);
      ctx.quadraticCurveTo(-15, 3, -22, -4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'adidas': {
      // Three ascending athletic bars
      const bars = [
        { x: -15, h: 9 },
        { x: -4, h: 15 },
        { x: 7, h: 21 },
      ];
      ctx.save();
      ctx.transform(1, 0, -0.35, 1, 0, 0);
      bars.forEach((b) => {
        ctx.fillRect(b.x, 10 - b.h, 7, b.h);
      });
      ctx.restore();
      break;
    }
    case 'puma': {
      // Leaping cat silhouette + compact wordmark
      ctx.beginPath();
      ctx.moveTo(-18, 7);
      ctx.quadraticCurveTo(-8, -3, 4, -7);
      ctx.quadraticCurveTo(14, -12, 20, -14);
      ctx.quadraticCurveTo(17, -4, 9, 1);
      ctx.quadraticCurveTo(-2, 4, -12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PUMA', -4, 15);
      break;
    }
    case 'umbro': {
      // Double diamond
      ctx.lineWidth = 3;
      const drawDia = (rx: number, ry: number) => {
        ctx.beginPath();
        ctx.moveTo(0, -ry);
        ctx.lineTo(rx, 0);
        ctx.lineTo(0, ry);
        ctx.lineTo(-rx, 0);
        ctx.closePath();
        ctx.stroke();
      };
      drawDia(21, 11);
      ctx.lineWidth = 2.2;
      drawDia(12, 6);
      break;
    }
    case 'kappa': {
      // Iconic back-to-back silhouette
      ctx.beginPath();
      ctx.arc(-5, -10, 3.2, 0, Math.PI * 2);
      ctx.arc(5, -10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-15, 11);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-2, 11);
      ctx.lineTo(2, 11);
      ctx.lineTo(7, -5);
      ctx.lineTo(15, 11);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'new_balance': {
      ctx.font = 'italic 900 22px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NB', 0, 1);
      ctx.fillRect(-19, -5, 11, 2.5);
      ctx.fillRect(-21, 0, 11, 2.5);
      break;
    }
    case 'reebok': {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-2, -12);
      ctx.lineTo(14, 10);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.quadraticCurveTo(0, -4, 19, -9);
      ctx.stroke();
      break;
    }
    case 'castore': {
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(4, 0);
      ctx.lineTo(18, -6);
      ctx.lineTo(6, 10);
      ctx.lineTo(-6, 10);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mizuno': {
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.quadraticCurveTo(-2, -14, 20, -4);
      ctx.quadraticCurveTo(4, 4, -20, 9);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      ctx.font = '800 14px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(supplier.toUpperCase().slice(0, 6), 0, 0);
      break;
    }
  }
  ctx.restore();
}

export function getSharedFabricPbrMaps(maxAnisotropy: number): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  if (!cachedFabricNormalMap) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const d = img.data;

    // Procedural athletic twill & micro-jacquard knit heightfield -> tangent-space normal map
    const hAt = (x: number, y: number) => {
      const warp = Math.sin((x / size) * Math.PI * 64);
      const weft = Math.sin((y / size) * Math.PI * 64);
      const twill = Math.sin(((x + y) / size) * Math.PI * 32);
      const jacquard = Math.sin((x / size) * Math.PI * 8) * Math.cos((y / size) * Math.PI * 8) * 0.45;
      return warp * weft * 0.42 + twill * 0.35 + jacquard;
    };

    const strength = 2.6;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (hAt((x + 1) % size, y) - hAt((x - 1 + size) % size, y)) * strength;
        const dy = (hAt(x, (y + 1) % size) - hAt(x, (y - 1 + size) % size)) * strength;
        const nz = 1.0;
        const len = Math.hypot(-dx, -dy, nz);
        const idx = (y * size + x) * 4;
        d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const nTex = new THREE.CanvasTexture(canvas);
    nTex.colorSpace = THREE.NoColorSpace;
    nTex.wrapS = THREE.RepeatWrapping;
    nTex.wrapT = THREE.RepeatWrapping;
    nTex.repeat.set(5, 5);
    nTex.anisotropy = maxAnisotropy;
    nTex.userData.sharedCached = true;
    nTex.needsUpdate = true;
    cachedFabricNormalMap = nTex;
  }

  if (!cachedJerseyRoughnessMap) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Base athletic polyester knit (~0.78 roughness -> 200 linear grayscale)
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, size, size);

    // Subtle fabric micro-grain
    ctx.fillStyle = '#dcdcdc';
    for (let y = 0; y < size; y += 4) {
      ctx.fillRect(0, y, size, 1);
    }

    // Ultra-breathable laser-perforated side flank mesh (higher roughness ~0.92)
    ctx.fillStyle = '#eaeaea';
    ctx.fillRect(0, 0, size * 0.08, size);
    ctx.fillRect(size * 0.44, 0, size * 0.12, size);
    ctx.fillRect(size * 0.92, 0, size * 0.08, size);

    // Semi-gloss heat-pressed vinyl zones (front sponsor, crest, supplier, back number)
    ctx.fillStyle = '#787878';
    ctx.fillRect(size * 0.16, size * 0.34, size * 0.18, size * 0.15); // Front sponsor area
    ctx.fillRect(size * 0.28, size * 0.18, size * 0.06, size * 0.09); // Crest satin gloss
    ctx.fillRect(size * 0.66, size * 0.23, size * 0.18, size * 0.44); // Back name & number vinyl

    const rTex = new THREE.CanvasTexture(canvas);
    rTex.colorSpace = THREE.NoColorSpace;
    rTex.anisotropy = maxAnisotropy;
    rTex.userData.sharedCached = true;
    rTex.needsUpdate = true;
    cachedJerseyRoughnessMap = rTex;
  }

  return {
    normalMap: cachedFabricNormalMap,
    roughnessMap: cachedJerseyRoughnessMap,
  };
}

export function getSharedSkinBumpMap(maxAnisotropy: number): THREE.CanvasTexture {
  if (!cachedSkinBumpMap) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = ((Math.sin(i * 19.31) * 43758.5453) % 1 + 1) % 1;
      const v = Math.round(116 + n * 28);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = maxAnisotropy;
    tex.userData.sharedCached = true;
    tex.needsUpdate = true;
    cachedSkinBumpMap = tex;
  }
  return cachedSkinBumpMap;
}

export function createPlayerFaceTexture(
  player: SquadPlayer,
  faceProfile: FaceArchetypeProfile,
  maxAnisotropy: number,
  clubName?: string,
  onRealPhotoApplied?: (sampledSkinHex?: string) => void
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const fallbackSkin = player.skinTone || '#d69d76';
  const hairCol = player.hairColor || '#181512';

  // SphereGeometry at rotY = 0 places U = 0.25 at +Z (center of face)
  const fx = size * 0.25;
  const fy = size * 0.5;

  const drawProceduralFaceBase = (skinHex: string) => {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle natural skin micro-grain & cheekbone highlight for close-up 1st-person realism
    ctx.save();
    const noseHl = ctx.createRadialGradient(fx, fy - 4, 2, fx, fy - 4, 22);
    noseHl.addColorStop(0, 'rgba(255, 244, 232, 0.16)');
    noseHl.addColorStop(1, 'rgba(255, 244, 232, 0)');
    ctx.fillStyle = noseHl;
    ctx.fillRect(fx - 44, fy - 46, 88, 92);
    ctx.restore();

    // Subtle organic skin tone warmth around cheeks, nose bridge, forehead, and neck shadows
    const cheekGradL = ctx.createRadialGradient(fx - 26, fy + 8, 4, fx - 26, fy + 8, 30);
    cheekGradL.addColorStop(0, 'rgba(185, 78, 66, 0.24)');
    cheekGradL.addColorStop(1, 'rgba(185, 78, 66, 0)');
    ctx.fillStyle = cheekGradL;
    ctx.fillRect(0, 0, size, size);

    const cheekGradR = ctx.createRadialGradient(fx + 26, fy + 8, 4, fx + 26, fy + 8, 30);
    cheekGradR.addColorStop(0, 'rgba(185, 78, 66, 0.24)');
    cheekGradR.addColorStop(1, 'rgba(185, 78, 66, 0)');
    ctx.fillStyle = cheekGradR;
    ctx.fillRect(0, 0, size, size);

    // Supraorbital & orbital ambient occlusion shadow under brows
    const eyeY = size * 0.445;
    const eyeOff = 18 * faceProfile.noseBridgeWidth;
    [-1, 1].forEach((side) => {
      const ex = fx + side * eyeOff;
      const sock = ctx.createRadialGradient(ex, eyeY, 2, ex, eyeY, 17);
      sock.addColorStop(0, 'rgba(38, 18, 10, 0.38)');
      sock.addColorStop(1, 'rgba(38, 18, 10, 0)');
      ctx.fillStyle = sock;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 17, 0, Math.PI * 2);
      ctx.fill();

      // Eyelash upper crease & natural lower lid shadow
      ctx.strokeStyle = 'rgba(24, 14, 9, 0.84)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - 1.2, 8.8, 4.9, side * -0.06, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(54, 28, 18, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 1.4, 7.8, 3.6, side * 0.04, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Sclera & Iris with limbal ring (UV backup under 3D eyes)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 7.6, 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = faceProfile.eyeColor;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 3.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, eyeY, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(ex - 1.2, eyeY - 1.2, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive realistic eyebrow hairs
      ctx.strokeStyle = hairCol;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 10.5, eyeY - 12);
      ctx.quadraticCurveTo(ex, eyeY - 16, ex + side * 10.5, eyeY - 11.5);
      ctx.stroke();
    });

    // Forehead highlight & subtle age expression lines
    const foreGrad = ctx.createRadialGradient(fx, size * 0.32, 4, fx, size * 0.32, 34);
    foreGrad.addColorStop(0, 'rgba(255, 240, 224, 0.14)');
    foreGrad.addColorStop(1, 'rgba(255, 240, 224, 0)');
    ctx.fillStyle = foreGrad;
    ctx.fillRect(fx - 40, size * 0.24, 80, 60);

    if (faceProfile.ageLines > 0.15) {
      ctx.strokeStyle = `rgba(60, 28, 16, ${0.14 * faceProfile.ageLines})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(fx - 20, size * (0.31 + i * 0.025));
        ctx.quadraticCurveTo(fx, size * (0.305 + i * 0.025), fx + 20, size * (0.31 + i * 0.025));
        ctx.stroke();
      }
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(fx + side * 11, size * 0.54);
        ctx.quadraticCurveTo(fx + side * 20, size * 0.59, fx + side * 19, size * 0.65);
        ctx.stroke();
      });
    }

    // Nose bridge highlight, philtrum groove & anatomical nostrils
    const noseBottomY = size * (0.525 + (faceProfile.noseLength - 1) * 0.04);
    const noseGrad = ctx.createLinearGradient(fx - 7, size * 0.43, fx + 7, noseBottomY);
    noseGrad.addColorStop(0, 'rgba(255, 244, 232, 0.22)');
    noseGrad.addColorStop(0.55, 'rgba(255, 244, 232, 0.34)');
    noseGrad.addColorStop(1, 'rgba(65, 32, 18, 0.30)');
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.ellipse(fx, (size * 0.45 + noseBottomY) * 0.5, 5.5 * faceProfile.noseBridgeWidth, 18.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle zygomatic cheekbone highlights
    [-1, 1].forEach((side) => {
      const ckX = fx + side * 26 * faceProfile.cheekboneProminence;
      const ckGrad = ctx.createRadialGradient(ckX, eyeY + 14, 2, ckX, eyeY + 14, 18);
      ckGrad.addColorStop(0, 'rgba(255, 242, 228, 0.16)');
      ckGrad.addColorStop(1, 'rgba(255, 242, 228, 0)');
      ctx.fillStyle = ckGrad;
      ctx.beginPath();
      ctx.arc(ckX, eyeY + 14, 18, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(42, 18, 10, 0.52)';
    ctx.beginPath();
    ctx.ellipse(fx - 5.2 * faceProfile.noseBridgeWidth, noseBottomY + 1, 2.7, 1.8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(fx + 5.2 * faceProfile.noseBridgeWidth, noseBottomY + 1, 2.7, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Soft philtrum dimple & nasolabial realism
    ctx.fillStyle = 'rgba(54, 26, 15, 0.16)';
    ctx.beginPath();
    ctx.ellipse(fx, (noseBottomY + size * 0.625) * 0.5, 2.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anatomical Lips (Cupid's bow upper lip + fuller lower lip + parting line)
    const mouthY = size * 0.625;
    const lipW = 15.5 * faceProfile.lipFullness;
    ctx.fillStyle = 'rgba(138, 62, 58, 0.64)';
    ctx.beginPath();
    ctx.moveTo(fx - lipW, mouthY);
    ctx.quadraticCurveTo(fx - lipW * 0.45, mouthY - 4.8 * faceProfile.lipFullness, fx, mouthY - 2.3);
    ctx.quadraticCurveTo(fx + lipW * 0.45, mouthY - 4.8 * faceProfile.lipFullness, fx + lipW, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 7.6 * faceProfile.lipFullness, fx - lipW, mouthY);
    ctx.closePath();
    ctx.fill();

    // Lower-lip highlight & under-lip shadow
    ctx.fillStyle = 'rgba(255, 215, 205, 0.18)';
    ctx.beginPath();
    ctx.ellipse(fx, mouthY + 3.4 * faceProfile.lipFullness, lipW * 0.42, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 20, 18, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - lipW + 1, mouthY);
    ctx.quadraticCurveTo(fx, mouthY + 1.4, fx + lipW - 1, mouthY);
    ctx.stroke();

    // Subtle stubble / five-o'clock shadow shading for male athletic realism
    if (faceProfile.stubbleDensity > 0.2) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, faceProfile.stubbleDensity * 0.36);
      ctx.fillStyle = hairCol;
      ctx.beginPath();
      ctx.ellipse(fx, size * 0.675, 40 * faceProfile.jawWidth, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.restore();
    }

    // Subtle jawline occlusion under chin
    const jawShadow = ctx.createLinearGradient(0, size * 0.72, 0, size * 0.92);
    jawShadow.addColorStop(0, 'rgba(0,0,0,0)');
    jawShadow.addColorStop(1, 'rgba(20, 10, 6, 0.34)');
    ctx.fillStyle = jawShadow;
    ctx.fillRect(0, size * 0.72, size, size * 0.25);
  };

  drawProceduralFaceBase(fallbackSkin);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  // Real-player portrait projection onto front hemisphere of sculpted 3D head (FIFA style)
  if (player.name && !player.isCustomPlayer && !player.isYouthGraduate && player.name.trim().length >= 3) {
    const url = `/api/media/player-photo-image?name=${encodeURIComponent(player.name)}&club=${encodeURIComponent(
      clubName || ''
    )}`;
    subscribeCachedImage(url, playerPhotoImageCache, playerPhotoCallbacks, (img) => {
      if (img.naturalWidth < 90 || img.naturalHeight < 90) return;

      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      let srcX = 0;
      let srcY = 0;
      let srcW = img.naturalWidth;
      let srcH = img.naturalHeight;

      if (aspect > 1.15) {
        // Landscape photo: tight center bust/face crop
        srcH = img.naturalHeight * 0.62;
        srcW = Math.min(img.naturalWidth, srcH * 0.74);
        srcX = (img.naturalWidth - srcW) * 0.5;
        srcY = img.naturalHeight * 0.06;
      } else if (aspect < 0.75) {
        // Tall upper-body/action shot: focus tightly on upper head/face
        srcW = img.naturalWidth * 0.52;
        srcH = Math.min(img.naturalHeight * 0.46, srcW * 1.32);
        srcX = (img.naturalWidth - srcW) * 0.5;
        srcY = img.naturalHeight * 0.05;
      } else {
        // Standard headshot portrait: tight forehead-to-chin framing
        srcW = img.naturalWidth * 0.56;
        srcH = img.naturalHeight * 0.64;
        srcX = (img.naturalWidth - srcW) * 0.5;
        srcY = img.naturalHeight * 0.07;
      }

      const patch = document.createElement('canvas');
      patch.width = 160;
      patch.height = 240;
      const pCtx = patch.getContext('2d')!;
      try {
        pCtx.filter = 'contrast(1.06) saturate(1.05)';
      } catch {
        // ignore if unsupported
      }
      pCtx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, patch.width, patch.height);
      try {
        pCtx.filter = 'none';
      } catch {
        // ignore
      }

      // Sample natural skin tone from cheek regions BEFORE feather mask so neck/ears/arms match real photo!
      let sampledHex: string | undefined;
      try {
        const sampleRegions = [
          pCtx.getImageData(40, 122, 16, 18).data,
          pCtx.getImageData(104, 122, 16, 18).data,
        ];
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        for (const buf of sampleRegions) {
          for (let i = 0; i < buf.length; i += 4) {
            if (buf[i + 3] < 200) continue;
            const r = buf[i];
            const g = buf[i + 1];
            const b = buf[i + 2];
            // Only sample plausible human skin pixels (exclude dark background/beards/bright glare)
            if (r > 55 && r > b && g > 38 && r + g + b < 720) {
              rSum += r;
              gSum += g;
              bSum += b;
              count++;
            }
          }
        }
        if (count > 24) {
          const toHex = (n: number) =>
            Math.max(0, Math.min(255, Math.round(n)))
              .toString(16)
              .padStart(2, '0');
          sampledHex = `#${toHex(rSum / count)}${toHex(gSum / count)}${toHex(bSum / count)}`;
        }
      } catch {
        // fallback to preset skinTone if sampling fails
      }

      // Feathered elliptical alpha mask: crisp center features, zero hard box seam at temples/jaw
      pCtx.globalCompositeOperation = 'destination-in';
      pCtx.save();
      pCtx.translate(80, 122);
      pCtx.scale(0.84, 1.22);
      const mask = pCtx.createRadialGradient(0, 0, 28, 0, 0, 92);
      mask.addColorStop(0, 'rgba(0,0,0,0.99)');
      mask.addColorStop(0.56, 'rgba(0,0,0,0.94)');
      mask.addColorStop(0.82, 'rgba(0,0,0,0.44)');
      mask.addColorStop(1, 'rgba(0,0,0,0)');
      pCtx.fillStyle = mask;
      pCtx.beginPath();
      pCtx.arc(0, 0, 94, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.restore();

      // Re-paint skin base with sampled real skin color and project face with 2:1 sphere UV compensation
      drawProceduralFaceBase(sampledHex || fallbackSkin);
      ctx.save();
      ctx.drawImage(patch, fx - 54, size * 0.295, 108, 212);
      ctx.restore();
      texture.needsUpdate = true;
      onRealPhotoApplied?.(sampledHex);
    });
  }

  return texture;
}

export function createPitchTexture(maxAnisotropy: number, stadium?: CustomStadiumConfig | null): THREE.CanvasTexture {
  const width = 2048;
  const height = 1360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const shade = stadium?.turfShade ?? 'esmeralda_vivo';
  const baseHex =
    shade === 'verde_classico' ? '#1e632b' : shade === 'noturno_profundo' ? '#135224' : '#1d762b';
  const lightStripe =
    shade === 'verde_classico'
      ? 'rgba(54, 146, 58, 0.38)'
      : shade === 'noturno_profundo'
      ? 'rgba(34, 118, 48, 0.4)'
      : 'rgba(72, 174, 54, 0.44)';
  const darkStripe =
    shade === 'verde_classico'
      ? 'rgba(18, 72, 28, 0.34)'
      : shade === 'noturno_profundo'
      ? 'rgba(10, 56, 24, 0.36)'
      : 'rgba(14, 78, 22, 0.38)';

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, width, height);

  const pattern = stadium?.turfPattern ?? 'listras_verticais';
  if (pattern === 'xadrez') {
    const cols = 16;
    const rows = 10;
    const cw = width / cols;
    const ch = height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? lightStripe : darkStripe;
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  } else if (pattern === 'diagonais') {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 6);
    const bandW = 130;
    for (let x = -width; x < width; x += bandW) {
      ctx.fillStyle = Math.floor(x / bandW) % 2 === 0 ? lightStripe : darkStripe;
      ctx.fillRect(x, -height * 1.5, bandW, height * 3);
    }
    ctx.restore();
  } else if (pattern === 'anel_central') {
    const cx0 = width / 2;
    const cy0 = height / 2;
    for (let r = 12; r >= 1; r--) {
      ctx.fillStyle = r % 2 === 0 ? lightStripe : darkStripe;
      ctx.beginPath();
      ctx.arc(cx0, cy0, r * 110, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const stripes = 18;
    const stripeW = width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? lightStripe : darkStripe;
      ctx.fillRect(i * stripeW, 0, stripeW, height);
    }

    const rows = 10;
    const rowH = height / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.025)';
      ctx.fillRect(0, r * rowH, width, rowH);
    }
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const i = (rowOff + x) * 4;
      const fineNoise = ((Math.sin(i * 12.9898 + x * 0.71) * 43758.5453) % 1) * 20 - 10;
      const bladeStreak = ((Math.sin((x * 1.9 + y * 0.35) * 4.13) * 19513.3) % 1) * 10 - 5;
      const n = fineNoise * 0.72 + bladeStreak * 0.55;
      d[i] = Math.max(0, Math.min(255, d[i] + n * 0.65));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.48));
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const padX = 96;
  const padY = 80;
  const pw = width - padX * 2;
  const ph = height - padY * 2;
  const cx = width / 2;
  const cy = height / 2;

  const drawWearZone = (zx: number, zy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(zx, zy);
    ctx.scale(1, ry / rx);
    const wearGrad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    wearGrad.addColorStop(0, `rgba(98, 76, 38, ${alpha})`);
    wearGrad.addColorStop(0.55, `rgba(74, 88, 36, ${alpha * 0.52})`);
    wearGrad.addColorStop(1, 'rgba(74, 88, 36, 0)');
    ctx.fillStyle = wearGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawWearZone(padX + 42, cy, 82, 132, 0.28);
  drawWearZone(padX + pw - 42, cy, 82, 132, 0.28);
  drawWearZone(cx, cy, 56, 56, 0.16);
  drawWearZone(padX + (11 / 105) * pw, cy, 26, 26, 0.2);
  drawWearZone(padX + pw - (11 / 105) * pw, cy, 26, 26, 0.2);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 7;

  ctx.strokeRect(padX, padY, pw, ph);

  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + ph);
  ctx.stroke();

  const centerR = (9.15 / 105) * pw;
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  const penW = (16.5 / 105) * pw;
  const penH = (40.3 / 68) * ph;
  const penTop = cy - penH / 2;

  const sixW = (5.5 / 105) * pw;
  const sixH = (18.32 / 68) * ph;
  const sixTop = cy - sixH / 2;

  const penSpotDist = (11 / 105) * pw;

  ctx.strokeRect(padX, penTop, penW, penH);
  ctx.strokeRect(padX, sixTop, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + penSpotDist, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + penSpotDist, cy, centerR, -0.64, 0.64);
  ctx.stroke();

  ctx.strokeRect(padX + pw - penW, penTop, penW, penH);
  ctx.strokeRect(padX + pw - sixW, sixTop, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + pw - penSpotDist, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + pw - penSpotDist, cy, centerR, Math.PI - 0.64, Math.PI + 0.64);
  ctx.stroke();

  const cr = 20;
  ctx.beginPath();
  ctx.arc(padX, padY, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY + ph, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + ph, cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createPitchRoughnessTexture(
  maxAnisotropy: number,
  stadium?: CustomStadiumConfig | null
): THREE.CanvasTexture {
  const width = 512;
  const height = 340;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, width, height);

  const pattern = stadium?.turfPattern ?? 'listras_verticais';
  if (pattern === 'xadrez') {
    const cols = 16;
    const rows = 10;
    const cw = width / cols;
    const ch = height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#bfbfbf' : '#e4e4e4';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  } else {
    const stripes = 18;
    const stripeW = width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#bcbcbc' : '#e2e2e2';
      ctx.fillRect(i * stripeW, 0, stripeW, height);
    }
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = ((Math.sin(i * 7.13) * 29173.4) % 1) * 34 - 17;
    const v = Math.max(115, Math.min(250, d[i] + n));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createJerseyTexture(
  colors: ClubColors,
  number: number,
  isGoalkeeper: boolean,
  maxAnisotropy: number,
  licensed?: LicensedKitMetadata,
  playerName?: string
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = isGoalkeeper ? colors.gkColor : colors.primary;
  const secColor = isGoalkeeper ? '#f8fafc' : colors.secondary;
  const accentColor = colors.accent || '#fbbf24';
  const lightJersey = isColorLight(baseColor);
  const inkContrast = lightJersey ? '#0f172a' : '#ffffff';

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const detailStyle = licensed?.kitDetailStyle ?? 'standard';

  if (!isGoalkeeper) {
    if (detailStyle === 'flamengo_hoops') {
      const bandH = size / 4;
      ctx.fillStyle = secColor;
      ctx.fillRect(0, bandH * 0.85, size, bandH * 0.95);
      ctx.fillRect(0, bandH * 2.75, size, bandH * 0.95);
    } else if (detailStyle === 'blaugrana_bold') {
      const stripes = 6;
      const sw = size / stripes;
      ctx.fillStyle = secColor;
      for (let i = 0; i < stripes; i += 2) {
        ctx.fillRect(i * sw, 0, sw, size);
      }
    } else if (detailStyle === 'psg_hechter') {
      // PSG classic wide Hechter center stripe flanked by crisp white pin-borders (front U=0.25 & back U=0.75)
      [size * 0.25, size * 0.75].forEach((cx) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 86, 0, 172, size);
        ctx.fillStyle = secColor;
        ctx.fillRect(cx - 72, 0, 144, size);
      });
    } else if (detailStyle === 'ajax_center') {
      // Ajax iconic wide red central column
      [size * 0.25, size * 0.75].forEach((cx) => {
        ctx.fillStyle = secColor;
        ctx.fillRect(cx - 108, 0, 216, size);
      });
    } else if (detailStyle === 'boca_band') {
      // Boca Juniors horizontal gold chest/back band
      ctx.fillStyle = secColor;
      ctx.fillRect(0, size * 0.34, size, size * 0.21);
    } else if (detailStyle === 'cruzeiro_stars') {
      // Subtle royal blue knit with 5 Southern Cross stars rendered on left chest
      ctx.save();
      ctx.fillStyle = '#ffffff';
      const scx = size * 0.328;
      const scy = size * 0.22;
      const stars: [number, number][] = [
        [0, -24],
        [0, 24],
        [-19, -4],
        [19, -6],
        [10, 10],
      ];
      stars.forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.arc(scx + ox, scy + oy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else if (detailStyle === 'tricolor_stripes') {
      const stripes = 12;
      const sw = size / stripes;
      for (let i = 0; i < stripes; i++) {
        if (i % 3 === 1) {
          ctx.fillStyle = secColor;
          ctx.fillRect(i * sw, 0, sw, size);
        } else if (i % 3 === 2) {
          ctx.fillStyle = accentColor;
          ctx.fillRect(i * sw, 0, sw * 0.35, size);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(i * sw + sw * 0.35, 0, sw * 0.18, size);
        }
      }
    } else if (detailStyle === 'sao_paulo_band') {
      ctx.fillStyle = secColor;
      ctx.fillRect(0, size * 0.31, size, size * 0.085);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, size * 0.395, size, size * 0.032);
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, size * 0.427, size, size * 0.085);
    } else if (detailStyle === 'corinthians_yoke') {
      ctx.fillStyle = secColor;
      ctx.fillRect(0, 0, size, size * 0.14);
      ctx.fillStyle = baseColor;
      ctx.fillRect(size * 0.1, size * 0.06, size * 0.3, size * 0.09);
      ctx.fillRect(size * 0.6, size * 0.06, size * 0.3, size * 0.09);
    } else if (detailStyle === 'croatia_checker') {
      const sq = size / 12;
      for (let r = 0; r < 12; r++) {
        for (let c = 0; c < 12; c++) {
          if ((r + c) % 2 === 1) {
            ctx.fillStyle = secColor;
            ctx.fillRect(c * sq, r * sq, sq, sq);
          }
        }
      }
    } else if (detailStyle === 'argentina_stripes') {
      const count = 8;
      const w = size / count;
      ctx.fillStyle = secColor;
      for (let i = 0; i < count; i += 2) {
        ctx.fillRect(i * w, 0, w, size);
      }
    } else if (detailStyle === 'brasil_canary') {
      // Iconic diamond jacquard motif subtly embossed in fabric
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 156, 59, 0.09)';
      ctx.lineWidth = 3;
      for (let ry = 80; ry < size; ry += 64) {
        for (let rx = 0; rx < size; rx += 64) {
          ctx.beginPath();
          ctx.moveTo(rx + 32, ry);
          ctx.lineTo(rx + 60, ry + 32);
          ctx.lineTo(rx + 32, ry + 64);
          ctx.lineTo(rx + 4, ry + 32);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (detailStyle === 'real_gold') {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.06)';
      for (let x = 0; x < size; x += 44) {
        ctx.fillRect(x, 0, 4, size);
      }
    } else if (colors.pattern === 'stripes') {
      const count = 10;
      const w = size / count;
      ctx.fillStyle = secColor;
      for (let i = 0; i < count; i += 2) {
        ctx.fillRect(i * w, 0, w, size);
      }
    } else if (colors.pattern === 'hoops') {
      const count = 8;
      const h = size / count;
      ctx.fillStyle = secColor;
      for (let i = 0; i < count; i += 2) {
        ctx.fillRect(0, i * h, size, h);
      }
    } else if (colors.pattern === 'band') {
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, size * 0.333, size, 7);
      ctx.fillRect(0, size * 0.530, size, 7);
      ctx.fillStyle = secColor;
      ctx.fillRect(0, size * 0.34, size, size * 0.19);
    } else if (colors.pattern === 'sash') {
      ctx.fillStyle = secColor;
      ctx.beginPath();
      ctx.moveTo(size * 0.05, 0);
      ctx.lineTo(size * 0.22, 0);
      ctx.lineTo(size * 0.48, size);
      ctx.lineTo(size * 0.31, size);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.55, 0);
      ctx.lineTo(size * 0.72, 0);
      ctx.lineTo(size * 0.96, size);
      ctx.lineTo(size * 0.79, size);
      ctx.closePath();
      ctx.fill();
    } else if (colors.pattern === 'half') {
      ctx.fillStyle = secColor;
      ctx.fillRect(size * 0.25, 0, size * 0.5, size);
    }
  }

  // Embossed micro-jacquard / dry-mesh / carbon / hex technical fabric weave
  const fabricPreset = licensed?.fabricPreset ?? 'aero_jacquard';
  ctx.save();
  const weaveTone = lightJersey ? 'rgba(15, 23, 42, 0.065)' : 'rgba(255, 255, 255, 0.065)';
  const weaveToneSoft = lightJersey ? 'rgba(15, 23, 42, 0.038)' : 'rgba(255, 255, 255, 0.04)';
  ctx.strokeStyle = weaveTone;
  ctx.fillStyle = weaveToneSoft;
  ctx.lineWidth = 2;
  if (fabricPreset === 'aero_jacquard') {
    for (let y = 40; y < size; y += 22) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const yOff = (x / 24) % 2 === 0 ? -4 : 4;
        if (x === 0) ctx.moveTo(x, y + yOff);
        else ctx.lineTo(x, y + yOff);
      }
      ctx.stroke();
    }
  } else if (fabricPreset === 'dry_mesh') {
    for (let y = 20; y < size; y += 14) {
      ctx.fillRect(0, y, size, 2);
      for (let x = (y % 28 === 0 ? 0 : 7); x < size; x += 14) {
        ctx.fillRect(x, y + 5, 3, 3);
      }
    }
  } else if (fabricPreset === 'hex_weave') {
    const stepX = 24;
    const stepY = 20;
    for (let row = 1; row < size / stepY; row++) {
      const cy = row * stepY;
      const offsetX = row % 2 === 0 ? 0 : stepX * 0.5;
      for (let col = 0; col <= size / stepX; col++) {
        const cx = col * stepX + offsetX;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + Math.PI / 6;
          const px = cx + Math.cos(ang) * 9;
          const py = cy + Math.sin(ang) * 9;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (fabricPreset === 'retro_ribbed') {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? weaveTone : 'rgba(0,0,0,0.03)';
      ctx.fillRect(x, 0, 3, size);
    }
  } else if (fabricPreset === 'carbon_stealth') {
    ctx.lineWidth = 2.5;
    for (let d = -size; d < size * 2; d += 18) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + size * 0.5, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d + size * 0.5, 0);
      ctx.lineTo(d, size);
      ctx.stroke();
    }
  } else if (fabricPreset === 'diamond_stitch') {
    ctx.lineWidth = 1.8;
    for (let y = 24; y < size; y += 26) {
      for (let x = ((y / 26) % 2 === 0 ? 14 : 28); x < size; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 9, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 9, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (fabricPreset === 'thermal_knit') {
    for (let y = 16; y < size; y += 18) {
      ctx.fillRect(0, y, size, 3);
    }
    for (let x = 0; x < size; x += 18) {
      ctx.fillRect(x, 0, 1.5, size);
    }
  } else {
    for (let x = 0; x < size; x += 12) {
      ctx.fillRect(x, 0, 2, size);
    }
  }
  ctx.restore();

  // Breathable laser-cut side underarm mesh panels (at U = 0.0, U = 0.5, U = 1.0 flanks)
  const drawSideMesh = (xStart: number, w: number) => {
    ctx.save();
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(xStart, size * 0.1, w, size * 0.84);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#020617';
    for (let my = size * 0.12; my < size * 0.92; my += 14) {
      for (let mx = xStart + 4; mx < xStart + w - 4; mx += 12) {
        ctx.fillRect(mx, my, 4, 5);
      }
    }
    ctx.restore();
  };
  drawSideMesh(0, 34);
  drawSideMesh(size * 0.5 - 24, 48);
  drawSideMesh(size - 34, 34);

  // Shading contour along waist & shoulders
  const torsoShade = ctx.createLinearGradient(0, 0, 0, size);
  torsoShade.addColorStop(0, 'rgba(255,255,255,0.06)');
  torsoShade.addColorStop(0.55, 'rgba(0,0,0,0)');
  torsoShade.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = torsoShade;
  ctx.fillRect(0, 0, size, size);

  // Authentic Collar Styling (front U = 0.25, back U = 0.75)
  const collar = licensed?.collar ?? 'v_neck';
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, size, 34);
  ctx.fillStyle = secColor;
  ctx.fillRect(0, 34, size, 10);

  if (collar === 'v_neck') {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(size * 0.25 - 64, 24);
    ctx.lineTo(size * 0.25 + 64, 24);
    ctx.lineTo(size * 0.25, 112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(size * 0.25 - 42, 20);
    ctx.lineTo(size * 0.25 + 42, 20);
    ctx.lineTo(size * 0.25, 84);
    ctx.closePath();
    ctx.fill();
  } else if (collar === 'polo') {
    ctx.fillStyle = secColor;
    ctx.fillRect(size * 0.25 - 78, 0, 156, 62);
    ctx.fillStyle = accentColor;
    ctx.fillRect(size * 0.25 - 12, 56, 24, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(size * 0.25, 76, 4.5, 0, Math.PI * 2);
    ctx.arc(size * 0.25, 100, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulder 3-stripes along top shoulder flanks if supplier uses shoulder stripes
  if (licensed?.shoulderStripes) {
    ctx.fillStyle = detailStyle === 'real_gold' ? '#d97706' : lightJersey ? '#0f172a' : accentColor;
    [-1, 1].forEach((side) => {
      const baseX = side < 0 ? size * 0.03 : size * 0.46;
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(baseX + k * 14, 48, 8, 92);
      }
    });
  }

  // === FRONT CHEST (U = 0.25 -> Canvas X = size * 0.25) ===
  // Right Chest (viewer left = U ~ 0.172): Official Kit Supplier Logo
  drawKitSupplierMark(
    ctx,
    licensed?.supplier ?? 'nike',
    size * 0.172,
    size * 0.22,
    1.62,
    inkContrast
  );

  // Left Chest (viewer right = U ~ 0.328) or Centered Band for São Paulo Home, overridable via customCrest placement
  const centeredBandCrest = !isGoalkeeper && detailStyle === 'sao_paulo_band';
  const hasCustomPos =
    licensed?.crestPosX !== undefined || licensed?.crestPosY !== undefined;
  const rawPosX = THREE.MathUtils.clamp(licensed?.crestPosX ?? 62, 28, 72);
  const rawPosY = THREE.MathUtils.clamp(licensed?.crestPosY ?? 25, 16, 58);
  const crestScale = THREE.MathUtils.clamp(licensed?.crestScale ?? 1.0, 0.65, 1.45);
  const crestCx =
    centeredBandCrest && !hasCustomPos
      ? size * 0.25
      : THREE.MathUtils.clamp(
          size * (0.25 + ((rawPosX - 50) / 12) * 0.078),
          size * 0.145,
          size * 0.355
        );
  const crestCy =
    centeredBandCrest && !hasCustomPos
      ? size * 0.41
      : THREE.MathUtils.clamp(
          size * (0.22 + ((rawPosY - 25) / 17) * 0.19),
          size * 0.14,
          size * 0.72
        );
  const maxDim = Math.round(84 * crestScale);
  const crestPatchSize = Math.max(96, Math.ceil(maxDim * 1.25));
  const patchLeft = Math.max(
    0,
    Math.min(size - crestPatchSize, Math.round(crestCx - crestPatchSize / 2))
  );
  const patchTop = Math.max(
    0,
    Math.min(size - crestPatchSize, Math.round(crestCy - crestPatchSize / 2))
  );
  const crestUnderlay = ctx.getImageData(
    patchLeft,
    patchTop,
    crestPatchSize,
    crestPatchSize
  );

  const drawFallbackCrest = () => {
    ctx.save();
    ctx.translate(crestCx, crestCy);
    ctx.scale(crestScale, crestScale);
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(-30, -32);
    ctx.lineTo(30, -32);
    ctx.lineTo(30, 6);
    ctx.quadraticCurveTo(0, 42, 0, 42);
    ctx.quadraticCurveTo(0, 42, -30, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = secColor;
    ctx.fillRect(-22, -12, 44, 12);
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillStyle = inkContrast;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((licensed?.clubShortName || 'FC').slice(0, 3), 0, 14);
    ctx.restore();
  };
  drawFallbackCrest();

  // Argentina World Champions center gold crest
  if (!isGoalkeeper && detailStyle === 'argentina_stripes') {
    ctx.save();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(size * 0.25 - 16, size * 0.205, 32, 38, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.font = '900 9px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAMPEÃO', size * 0.25, size * 0.225);
    ctx.restore();
  }

  // Center Front Chest (U = 0.25): Sublimated Main Sponsor Lockup OR National Team Chest Number
  const drawMainChest = () => {
    ctx.save();
    const chestX = size * 0.25;
    if (licensed && licensed.mainSponsor) {
      const sp = licensed.mainSponsor;
      const baseSpY = centeredBandCrest ? size * 0.61 : size * 0.435;

      if (sp === 'SPOTIFY') {
        const spColor = '#1ed760';
        ctx.fillStyle = spColor;
        ctx.beginPath();
        ctx.arc(chestX - 66, baseSpY - 2, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#062814';
        ctx.lineWidth = 2.6;
        [-4, 1, 6].forEach((dy, idx) => {
          ctx.beginPath();
          ctx.arc(chestX - 66, baseSpY + 9 + dy, 12 - idx * 2.5, Math.PI * 1.18, Math.PI * 1.82);
          ctx.stroke();
        });
        ctx.font = '900 34px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.strokeText('Spotify', chestX - 42, baseSpY);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('Spotify', chestX - 42, baseSpY);
      } else if (sp === 'RED BULL') {
        ctx.fillStyle = '#dc2626';
        ctx.font = '900 34px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText('Red Bull', chestX, baseSpY - 4);
        ctx.fillText('Red Bull', chestX, baseSpY - 4);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(chestX, baseSpY + 20, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const onBand = !isGoalkeeper && (detailStyle === 'boca_band' || (colors.pattern === 'band' && detailStyle === 'standard'));
        const surfaceLight = onBand ? isColorLight(secColor) : lightJersey;
        const spInk = detailStyle === 'boca_band' ? '#ffffff' : surfaceLight ? '#0f172a' : '#ffffff';
        const spFontSize = sp.length > 13 ? 25 : sp.length > 9 ? 31 : 38;
        ctx.font = `900 ${spFontSize}px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = surfaceLight ? 'rgba(255,255,255,0.88)' : 'rgba(5, 8, 14, 0.94)';
        const spY = licensed.mainSponsorSub ? baseSpY - 12 : baseSpY;
        ctx.strokeText(sp, chestX, spY);
        ctx.fillStyle = spInk;
        ctx.fillText(sp, chestX, spY);

        if (licensed.mainSponsorSub) {
          ctx.font = '700 18px "Barlow Condensed", sans-serif';
          ctx.lineWidth = 4;
          ctx.strokeText(licensed.mainSponsorSub, chestX, baseSpY + 18);
          ctx.fillStyle = onBand ? spInk : accentColor;
          ctx.fillText(licensed.mainSponsorSub, chestX, baseSpY + 18);
        }
      }
    } else {
      // National Team Authentic Center Chest Match Number
      ctx.font = '900 94px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10;
      ctx.strokeStyle = lightJersey ? 'rgba(255,255,255,0.85)' : 'rgba(8, 12, 20, 0.88)';
      ctx.strokeText(String(number), chestX, size * 0.42);
      ctx.fillStyle = detailStyle === 'brasil_canary' ? '#009c3b' : inkContrast;
      ctx.fillText(String(number), chestX, size * 0.42);
    }
    ctx.restore();
  };
  drawMainChest();

  // Authentic Woven Bottom Hem Jock-Tag Badge
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(size * 0.165, size * 0.89, 52, 24);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(size * 0.165, size * 0.89, 52, 24);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 11px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MATCH PRO', size * 0.165 + 26, size * 0.905);
  ctx.restore();

  // === BACK OF JERSEY (U = 0.75 -> Canvas X = size * 0.75) ===
  const backX = size * 0.75;
  const surname = (playerName || '')
    .trim()
    .split(/\s+/)
    .slice(-1)[0]
    .toUpperCase()
    .slice(0, 13);

  // Upper Back Sponsor (above player name)
  if (licensed?.backSponsor) {
    ctx.save();
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(6, 10, 16, 0.82)';
    ctx.strokeText(licensed.backSponsor, backX, size * 0.13);
    ctx.fillStyle = inkContrast;
    ctx.fillText(licensed.backSponsor, backX, size * 0.13);
    ctx.restore();
  }

  // Player Surname on Upper Back
  if (surname) {
    ctx.save();
    const nameSize = surname.length > 9 ? 42 : 52;
    ctx.font = `900 ${nameSize}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = lightJersey ? 'rgba(255,255,255,0.85)' : 'rgba(6, 10, 16, 0.92)';
    ctx.strokeText(surname, backX, size * 0.25);
    ctx.fillStyle = inkContrast;
    ctx.fillText(surname, backX, size * 0.25);
    ctx.restore();
  }

  // Large Official Back Number + subtle micro-perforated pro-kit styling
  ctx.save();
  ctx.font = '900 310px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 22;
  ctx.strokeStyle = lightJersey ? 'rgba(255,255,255,0.86)' : 'rgba(6, 10, 16, 0.92)';
  ctx.strokeText(String(number), backX, size * 0.56);
  ctx.fillStyle = inkContrast;
  ctx.fillText(String(number), backX, size * 0.56);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  // Composite real licensed club crest PNG/SVG onto Left Chest preserving aspect ratio and stripping opaque box backgrounds
  if (licensed?.crestUrl) {
    const crestUrl = licensed.crestUrl;
    subscribeCachedImage(crestUrl, crestImageCache, crestPendingCallbacks, (img) => {
      let drawable: CanvasImageSource = img;
      let drawW = img.naturalWidth;
      let drawH = img.naturalHeight;

      const cachedCutout = crestCutoutCanvasCache.get(crestUrl);
      if (cachedCutout) {
        drawable = cachedCutout;
        drawW = cachedCutout.width;
        drawH = cachedCutout.height;
      } else {
        const res = cutoutCrestToCanvas(img, { tolerance: 34, maxSize: 256 });
        if (res && res.hadOpaqueBackground) {
          crestCutoutCanvasCache.set(crestUrl, res.canvas);
          drawable = res.canvas;
          drawW = res.canvas.width;
          drawH = res.canvas.height;
        }
      }

      ctx.putImageData(crestUnderlay, patchLeft, patchTop);
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      const aspect = drawW / Math.max(1, drawH);
      const targetW = aspect >= 1 ? maxDim : maxDim * aspect;
      const targetH = aspect >= 1 ? maxDim / aspect : maxDim;
      ctx.drawImage(drawable, crestCx - targetW / 2, crestCy - targetH / 2, targetW, targetH);
      ctx.restore();
      texture.needsUpdate = true;
    });
  }

  return texture;
}

export function createSleeveTexture(
  colors: ClubColors,
  isGoalkeeper: boolean,
  maxAnisotropy: number,
  licensed?: LicensedKitMetadata
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = isGoalkeeper
    ? colors.gkColor
    : licensed?.sleeveColor || colors.primary;
  const accentColor = colors.accent || '#fbbf24';
  const light = isColorLight(baseColor);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric micro-weave
  ctx.fillStyle = light ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.04)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 1);
  }

  // Ribbed sleeve cuff border
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, size - 28, size, 18);
  ctx.fillStyle = isGoalkeeper ? '#f8fafc' : colors.secondary;
  ctx.fillRect(0, size - 10, size, 10);

  // Outer sleeve competition patch & sleeve sponsor
  const badgeText = (licensed?.competitionBadge || 'PRO').slice(0, 10);
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(size * 0.25 - 32, size * 0.22, 64, 48, 8);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, size * 0.25, size * 0.22 + 24);

  if (licensed?.sleeveSponsor) {
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillStyle = light ? '#0f172a' : '#f8fafc';
    ctx.fillText(licensed.sleeveSponsor.slice(0, 10), size * 0.75, size * 0.48);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createShortsTexture(
  colors: ClubColors,
  number: number,
  isGoalkeeper: boolean,
  maxAnisotropy: number,
  licensed?: LicensedKitMetadata
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = isGoalkeeper ? '#0f172a' : colors.shorts;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(0,0,0,0.055)';
  for (let y = 0; y < size; y += 8) {
    ctx.fillRect(0, y, size, 2);
  }

  // Waistband elastic & hem piping
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, size, 26);

  // Side vertical accent piping
  ctx.fillStyle = colors.accent;
  ctx.fillRect(size * 0.48, 0, 14, size);
  ctx.fillStyle = isGoalkeeper ? '#f8fafc' : colors.secondary;
  ctx.fillRect(size * 0.515, 0, 9, size);

  // Lower hem accent border
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, size - 22, size, 22);

  // Front-facing shorts thigh number (U = 0.25 matches thigh rotY = -PI/2)
  const isLight = isColorLight(base);
  const ink = isLight ? '#0f172a' : '#f8fafc';
  ctx.font = '900 144px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.82)' : 'rgba(5,8,12,0.9)';
  ctx.strokeText(String(number), size * 0.26, size * 0.64);
  ctx.fillStyle = ink;
  ctx.fillText(String(number), size * 0.26, size * 0.64);

  // Small kit supplier logo on upper thigh
  drawKitSupplierMark(ctx, licensed?.supplier ?? 'nike', size * 0.26, size * 0.34, 1.0, ink);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSocksTexture(
  colors: ClubColors,
  isGoalkeeper: boolean,
  maxAnisotropy: number,
  licensed?: LicensedKitMetadata
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = isGoalkeeper ? colors.gkColor : colors.socks;
  const band = isGoalkeeper ? '#0f172a' : colors.secondary;
  const isLight = isColorLight(base);
  const ink = isLight ? '#0f172a' : '#f8fafc';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Ribbed elastic knee cuff stripes & calf knit band
  ctx.fillStyle = band;
  ctx.fillRect(0, 12, size, 22);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, 40, size, 10);
  ctx.fillStyle = band;
  ctx.fillRect(0, size * 0.45, size, 16);

  // Vertical ribbed knit texture
  ctx.fillStyle = 'rgba(0,0,0,0.075)';
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 2, size);
  }

  // Front shin supplier mark + club initials
  drawKitSupplierMark(ctx, licensed?.supplier ?? 'nike', size * 0.25, size * 0.31, 0.72, ink);
  if (licensed?.clubShortName) {
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.fillText(licensed.clubShortName.slice(0, 3), size * 0.25, size * 0.64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFootballTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.025)';
  for (let y = 0; y < size; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < size; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const cols = 6;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.5;
      const y = r * ch + ch * 0.5;

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const px = x + Math.cos(ang) * 76;
        const py = y + Math.sin(ang) * 76;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      const palette = ['#0b1633', '#c8102e', '#047857'];
      ctx.fillStyle = palette[(r + c) % palette.length];
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
        const px = x + Math.cos(ang) * 44;
        const py = y + Math.sin(ang) * 44;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFootballBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * 0.5;
      const y = r * ch + ch * 0.5;
      ctx.strokeStyle = '#404040';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const px = x + Math.cos(ang) * 38;
        const py = y + Math.sin(ang) * 38;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createLedBoardTexture(competition: Competition, maxAnisotropy: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 112;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const panels = [
    { bg: '#090b0f', accent: '#ffffff', label: 'PRO SPORT', sub: '///', textCol: '#ffffff' },
    { bg: '#b91c1c', accent: '#f8fafc', label: 'FLY MUNDIAL', sub: 'AIRWAYS', textCol: '#ffffff' },
    { bg: '#071b13', accent: competition.accentColor || '#10b981', label: competition.shortName.toUpperCase(), sub: 'OFICIAL 2026', textCol: '#fde047' },
    { bg: '#4c0519', accent: '#f43f5e', label: 'MUNDIAL AIR', sub: 'GLOBAL', textCol: '#ffffff' },
    { bg: '#0f172a', accent: '#38bdf8', label: 'FUTEBOL 3D', sub: 'AO VIVO', textCol: '#f8fafc' },
    { bg: '#111827', accent: '#fbbf24', label: competition.name.slice(0, 18).toUpperCase(), sub: 'FIFA PRO', textCol: '#fbbf24' },
  ];

  const pw = width / panels.length;
  panels.forEach((p, idx) => {
    const x0 = idx * pw;
    ctx.fillStyle = p.bg;
    ctx.fillRect(x0, 0, pw, height);

    ctx.fillStyle = p.accent;
    ctx.fillRect(x0, 0, pw, 6);
    ctx.fillRect(x0, height - 6, pw, 6);

    ctx.fillStyle = '#020617';
    ctx.fillRect(x0, 0, 6, height);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.textCol;
    ctx.font = '800 42px "Barlow Condensed", sans-serif';
    ctx.fillText(p.label, x0 + pw * 0.44, height / 2);

    ctx.fillStyle = p.accent;
    ctx.font = '700 22px "Barlow Condensed", sans-serif';
    ctx.fillText(p.sub, x0 + pw * 0.84, height / 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeTexture(
  preset: 'night' | 'sunset' | 'orange_dusk' | 'dawn_mist' | 'day' | 'heavy_rain'
): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (preset === 'night') {
    grad.addColorStop(0, '#010308');
    grad.addColorStop(0.42, '#040a16');
    grad.addColorStop(0.58, '#0b1628');
    grad.addColorStop(0.76, '#050b14');
    grad.addColorStop(1, '#02050a');
  } else if (preset === 'sunset') {
    grad.addColorStop(0, '#131630');
    grad.addColorStop(0.32, '#432049');
    grad.addColorStop(0.49, '#c2410c');
    grad.addColorStop(0.58, '#fb923c');
    grad.addColorStop(0.76, '#271728');
    grad.addColorStop(1, '#0e1312');
  } else if (preset === 'orange_dusk') {
    grad.addColorStop(0, '#1f112a');
    grad.addColorStop(0.28, '#7c2d12');
    grad.addColorStop(0.47, '#ea580c');
    grad.addColorStop(0.57, '#fdba74');
    grad.addColorStop(0.74, '#431407');
    grad.addColorStop(1, '#120a07');
  } else if (preset === 'dawn_mist') {
    grad.addColorStop(0, '#334e68');
    grad.addColorStop(0.34, '#627d98');
    grad.addColorStop(0.51, '#cbd5e1');
    grad.addColorStop(0.61, '#fde68a');
    grad.addColorStop(0.76, '#94a3b8');
    grad.addColorStop(1, '#1e293b');
  } else if (preset === 'heavy_rain') {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.35, '#1e293b');
    grad.addColorStop(0.54, '#334155');
    grad.addColorStop(0.76, '#1e293b');
    grad.addColorStop(1, '#090f1a');
  } else {
    grad.addColorStop(0, '#1d5fd6');
    grad.addColorStop(0.35, '#4ea3f0');
    grad.addColorStop(0.55, '#bae6fd');
    grad.addColorStop(0.74, '#7cc4e8');
    grad.addColorStop(1, '#1c3b28');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (preset === 'orange_dusk' || preset === 'dawn_mist') {
    const sunX = preset === 'orange_dusk' ? width * 0.28 : width * 0.72;
    const sunY = height * 0.52;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    sunGlow.addColorStop(
      0,
      preset === 'orange_dusk' ? 'rgba(255, 237, 213, 0.78)' : 'rgba(254, 243, 199, 0.55)'
    );
    sunGlow.addColorStop(
      0.35,
      preset === 'orange_dusk' ? 'rgba(251, 146, 60, 0.42)' : 'rgba(253, 224, 71, 0.22)'
    );
    sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();
  }

  if (preset === 'night') {
    for (let i = 0; i < 240; i++) {
      const sx = ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1 * width;
      const sy = ((Math.sin(i * 47.3) * 19372.1) % 1 + 1) % 1 * (height * 0.42);
      const r = i % 7 === 0 ? 1.5 : 0.9;
      ctx.fillStyle = `rgba(241, 245, 249, ${0.35 + (i % 5) * 0.13})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const cloudCount = preset === 'heavy_rain' ? 28 : 18;
    for (let i = 0; i < cloudCount; i++) {
      const cx = (i / cloudCount) * width + (i % 3) * 28;
      const cy = height * (preset === 'heavy_rain' ? 0.24 + (i % 5) * 0.06 : 0.28 + (i % 4) * 0.05);
      const rx = 95 + (i % 5) * 32;
      const ry = 16 + (i % 3) * 7;
      const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      const tint =
        preset === 'sunset'
          ? 'rgba(253, 186, 116, 0.24)'
          : preset === 'orange_dusk'
          ? 'rgba(251, 146, 60, 0.28)'
          : preset === 'dawn_mist'
          ? 'rgba(226, 232, 240, 0.34)'
          : preset === 'heavy_rain'
          ? 'rgba(15, 23, 42, 0.48)'
          : 'rgba(255, 255, 255, 0.28)';
      cGrad.addColorStop(0, tint);
      cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTracksuitJacketTexture(
  colors: ClubColors,
  maxAnisotropy: number,
  clubShortName = 'PRO'
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = '#111827';
  const chestColor = colors.primary || '#0f766e';
  const accent = colors.accent || '#fbbf24';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Upper chest athletic color block (wraps U = 0..1, front centered at U=0.25)
  ctx.fillStyle = chestColor;
  ctx.fillRect(0, 0, size, size * 0.44);

  // Piping stripe separator
  ctx.fillStyle = accent;
  ctx.fillRect(0, size * 0.43, size, 10);

  // Center front zipper (U = 0.25)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(size * 0.25 - 3, 24, 6, size - 24);
  ctx.fillStyle = '#334155';
  ctx.fillRect(size * 0.25 - 8, 24, 5, size - 24);
  ctx.fillRect(size * 0.25 + 3, 24, 5, size - 24);

  // Stand-up track collar
  ctx.fillStyle = colors.secondary || '#f8fafc';
  ctx.fillRect(0, 0, size, 26);

  // Left chest embroidered shield badge
  const cx = size * 0.33;
  const cy = size * 0.23;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 13px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clubShortName.slice(0, 3).toUpperCase(), cx, cy);

  // Back club wordmark (U = 0.75)
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 32px "Barlow Condensed", sans-serif';
  ctx.fillText(clubShortName.toUpperCase(), size * 0.75, size * 0.25);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}


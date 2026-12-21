export interface CrestCutoutOptions {
  /** Color distance tolerance (0..100, default 40) */
  tolerance?: number;
  /** Also remove enclosed background-colored pockets inside the emblem (default false) */
  removeInnerPockets?: boolean;
  /** Max square output dimension in pixels (default 384) */
  maxSize?: number;
}

export interface CrestCutoutResult {
  dataUrl: string;
  hadOpaqueBackground: boolean;
  trimmed: boolean;
}

interface RgbSample {
  r: number;
  g: number;
  b: number;
  count: number;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Perceptually weighted RGB Euclidean distance
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

function isLowSaturation(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min <= 26;
}

function detectBorderBackgroundColors(
  data: Uint8ClampedArray,
  w: number,
  h: number
): { bgColors: [number, number, number][]; transparentBorderRatio: number } {
  const buckets = new Map<number, RgbSample>();
  let totalBorder = 0;
  let transparentBorder = 0;

  const samplePixel = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    totalBorder++;
    const a = data[idx + 3];
    if (a < 28) {
      transparentBorder++;
      return;
    }
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const qr = r >> 3;
    const qg = g >> 3;
    const qb = b >> 3;
    const key = (qr << 10) | (qg << 5) | qb;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count++;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  };

  for (let x = 0; x < w; x++) {
    samplePixel(x, 0);
    if (h > 1) samplePixel(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    samplePixel(0, y);
    if (w > 1) samplePixel(w - 1, y);
  }

  const transparentBorderRatio = totalBorder > 0 ? transparentBorder / totalBorder : 0;
  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const bgColors: [number, number, number][] = [];

  if (sorted.length > 0) {
    const primary = sorted[0];
    const pR = Math.round(primary.r / primary.count);
    const pG = Math.round(primary.g / primary.count);
    const pB = Math.round(primary.b / primary.count);
    bgColors.push([pR, pG, pB]);

    // Detect checkerboard alternating second color (e.g. fake PNG transparency grid)
    if (sorted.length > 1 && isLowSaturation(pR, pG, pB)) {
      const secondary = sorted[1];
      const sR = Math.round(secondary.r / secondary.count);
      const sG = Math.round(secondary.g / secondary.count);
      const sB = Math.round(secondary.b / secondary.count);
      const opaqueBorder = Math.max(1, totalBorder - transparentBorder);
      if (
        secondary.count / opaqueBorder >= 0.16 &&
        isLowSaturation(sR, sG, sB) &&
        colorDist(pR, pG, pB, sR, sG, sB) > 12
      ) {
        bgColors.push([sR, sG, sB]);
      }
    }
  }

  return { bgColors, transparentBorderRatio };
}

function matchesBackground(
  r: number,
  g: number,
  b: number,
  a: number,
  bgColors: [number, number, number][],
  tol: number
): boolean {
  if (a < 28) return true;
  for (let i = 0; i < bgColors.length; i++) {
    const bg = bgColors[i];
    if (colorDist(r, g, b, bg[0], bg[1], bg[2]) <= tol) {
      return true;
    }
  }
  return false;
}

function minDistanceToBg(
  r: number,
  g: number,
  b: number,
  bgColors: [number, number, number][]
): number {
  let best = 999;
  for (let i = 0; i < bgColors.length; i++) {
    const bg = bgColors[i];
    const d = colorDist(r, g, b, bg[0], bg[1], bg[2]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Synchronously strips solid / checkerboard background connected to the image edges
 * from an already-loaded HTMLImageElement, trims excess transparent margin, and returns
 * a clean square canvas (or null if canvas read is CORS-tainted).
 */
export function cutoutCrestToCanvas(
  img: HTMLImageElement,
  options: CrestCutoutOptions = {}
): { canvas: HTMLCanvasElement; hadOpaqueBackground: boolean; trimmed: boolean } | null {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW < 8 || natH < 8) return null;

  const maxSize = options.maxSize ?? 384;
  const tol = Math.max(12, Math.min(95, options.tolerance ?? 40));
  const removeInnerPockets = Boolean(options.removeInnerPockets);

  const scale = Math.min(1, maxSize / Math.max(natW, natH));
  const w = Math.max(16, Math.round(natW * scale));
  const h = Math.max(16, Math.round(natH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) return null;

  workCtx.clearRect(0, 0, w, h);
  workCtx.drawImage(img, 0, 0, w, h);

  let imgData: ImageData;
  try {
    imgData = workCtx.getImageData(0, 0, w, h);
  } catch {
    return null;
  }

  const data = imgData.data;
  const { bgColors, transparentBorderRatio } = detectBorderBackgroundColors(data, w, h);

  // If perimeter is already transparent AND not a fake checkerboard, just trim padding
  const alreadyTransparent = transparentBorderRatio >= 0.85;
  let hadOpaqueBackground = false;

  if (!alreadyTransparent && bgColors.length > 0) {
    hadOpaqueBackground = true;
    const totalPixels = w * h;
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let qHead = 0;
    let qTail = 0;

    const trySeed = (x: number, y: number) => {
      const p = y * w + x;
      if (visited[p]) return;
      const idx = p * 4;
      if (matchesBackground(data[idx], data[idx + 1], data[idx + 2], data[idx + 3], bgColors, tol)) {
        visited[p] = 1;
        queue[qTail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    // 8-way BFS flood fill from outer border
    while (qHead < qTail) {
      const p = queue[qHead++];
      const x = p % w;
      const y = (p / w) | 0;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const np = ny * w + nx;
          if (visited[np]) continue;
          const nIdx = np * 4;
          if (
            matchesBackground(
              data[nIdx],
              data[nIdx + 1],
              data[nIdx + 2],
              data[nIdx + 3],
              bgColors,
              tol
            )
          ) {
            visited[np] = 1;
            queue[qTail++] = np;
          }
        }
      }
    }

    // Optional: remove enclosed internal pockets that closely match the exterior background
    if (removeInnerPockets) {
      const strictTol = Math.max(10, tol * 0.78);
      for (let p = 0; p < totalPixels; p++) {
        if (visited[p]) continue;
        const idx = p * 4;
        if (
          matchesBackground(data[idx], data[idx + 1], data[idx + 2], data[idx + 3], bgColors, strictTol)
        ) {
          visited[p] = 1;
        }
      }
    }

    // Clear visited background pixels
    for (let p = 0; p < totalPixels; p++) {
      if (visited[p]) {
        data[p * 4 + 3] = 0;
      }
    }

    // Smooth anti-aliased 1px edge feathering on boundary pixels adjacent to cleared mask
    const softMax = tol * 1.68;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (visited[p]) continue;
        const idx = p * 4;
        const origAlpha = data[idx + 3];
        if (origAlpha < 16) continue;

        const touchesBg =
          visited[p - 1] ||
          visited[p + 1] ||
          visited[p - w] ||
          visited[p + w];
        if (!touchesBg) continue;

        const dist = minDistanceToBg(data[idx], data[idx + 1], data[idx + 2], bgColors);
        if (dist < softMax) {
          const t = Math.max(0, Math.min(1, (dist - tol * 0.72) / (softMax - tol * 0.72)));
          data[idx + 3] = Math.round(origAlpha * t * t);
        }
      }
    }

    workCtx.putImageData(imgData, 0, 0);
  }

  // Tightly crop non-transparent emblem bounds with 4% clean padding into square output
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(rowOff + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    // Safety fallback: return original un-erased canvas if flood-fill removed everything
    workCtx.clearRect(0, 0, w, h);
    workCtx.drawImage(img, 0, 0, w, h);
    return { canvas: workCanvas, hadOpaqueBackground: false, trimmed: false };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const boxSide = Math.max(cropW, cropH);
  const margin = Math.round(boxSide * 0.045);
  const outSide = Math.min(maxSize, boxSide + margin * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSide;
  outCanvas.height = outSide;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return { canvas: workCanvas, hadOpaqueBackground, trimmed: false };

  const innerSpan = outSide - margin * 2;
  const fitScale = innerSpan / boxSide;
  const destW = cropW * fitScale;
  const destH = cropH * fitScale;
  const destX = (outSide - destW) / 2;
  const destY = (outSide - destH) / 2;

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, minX, minY, cropW, cropH, destX, destY, destW, destH);

  const trimmed = minX > 2 || minY > 2 || maxX < w - 3 || maxY < h - 3;
  return { canvas: outCanvas, hadOpaqueBackground, trimmed };
}

function loadCorsOrProxiedImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const tryLoad = (src: string, canRetryProxy: boolean) => {
      const img = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (canRetryProxy && /^https?:\/\//i.test(url)) {
          tryLoad(`/api/media/crest-external?url=${encodeURIComponent(url)}`, false);
        } else {
          reject(new Error('Falha ao carregar imagem do símbolo.'));
        }
      };
      img.src = src;
    };

    tryLoad(url, true);
  });
}

export async function cutoutCrestImage(
  source: string,
  options: CrestCutoutOptions = {}
): Promise<CrestCutoutResult> {
  let img = await loadCorsOrProxiedImage(source);
  let res = cutoutCrestToCanvas(img, options);

  // If CORS blocked pixel reading (tainted canvas) and source is external HTTP(S), retry via same-origin proxy
  if (!res && /^https?:\/\//i.test(source)) {
    img = await loadCorsOrProxiedImage(`/api/media/crest-external?url=${encodeURIComponent(source)}`);
    res = cutoutCrestToCanvas(img, options);
  }

  if (!res) {
    throw new Error('Não foi possível recortar o fundo desta imagem.');
  }

  return {
    dataUrl: res.canvas.toDataURL('image/png'),
    hadOpaqueBackground: res.hadOpaqueBackground,
    trimmed: res.trimmed,
  };
}

// Palette d'une image, calculée dans le navigateur à partir d'une petite vignette :
// chaque création des futilités habille sa planche et sa visionneuse de ses propres
// couleurs (aucune donnée inventée : tout vient des pixels de l'image).

export interface Palette {
  /** Teinte dominante vive, lisible sur fond sombre (cadres, titres, boutons). */
  vivid: string;
  /** Seconde teinte, différente de la première quand l'image en a une. */
  alt: string;
  /** Fond profond dans la teinte dominante. */
  deep: string;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

const BUCKETS = 12;

/**
 * Palette à partir de pixels RGBA. Les teintes sont regroupées en 12 familles,
 * pondérées par la saturation ; une image en noir et blanc reçoit une palette
 * neutre réchauffée par `fallback` (teinte de repli, en degrés).
 */
export function paletteFromPixels(data: ArrayLike<number>, fallbackHue = 43): Palette {
  const score = new Array<number>(BUCKETS).fill(0);
  const sumH = new Array<number>(BUCKETS).fill(0);
  const sumS = new Array<number>(BUCKETS).fill(0);
  let colourful = 0, total = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    total++;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.22 || l < 0.12 || l > 0.9) continue;
    colourful++;
    // Pondération : les couleurs franches comptent plus ; les tons chair (orangés peu
    // saturés), présents sur presque tous les portraits, comptent beaucoup moins.
    const skin = h >= 8 && h <= 48 && s < 0.72;
    const w = s * s * (1 - Math.abs(l - 0.5) * 1.4) * (skin ? 0.2 : 1);
    const k = Math.floor(h / (360 / BUCKETS)) % BUCKETS;
    score[k] += w; sumH[k] += h * w; sumS[k] += s * w;
  }
  const order = score.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]).map(([, k]) => k);
  const top = order[0];
  // Image presque sans couleur : palette neutre, légèrement teintée.
  if (!total || colourful / total < 0.04 || score[top] === 0) {
    return { vivid: hsl(fallbackHue, 0.55, 0.62), alt: hsl(fallbackHue + 180, 0.12, 0.6), deep: hsl(fallbackHue, 0.06, 0.1) };
  }
  const hueOf = (k: number) => sumH[k] / score[k];
  const satOf = (k: number) => sumS[k] / score[k];
  // Seconde teinte : une famille assez éloignée (au moins 3 crans), sinon la complémentaire douce.
  const far = order.find((k) => score[k] > score[top] * 0.12 && Math.min(Math.abs(k - top), BUCKETS - Math.abs(k - top)) >= 3);
  const h1 = hueOf(top), s1 = satOf(top);
  const h2 = far !== undefined ? hueOf(far) : (h1 + 150) % 360;
  const s2 = far !== undefined ? satOf(far) : s1 * 0.6;
  return {
    vivid: hsl(h1, clamp(s1 * 1.15, 0.72, 0.92), 0.6),
    alt: hsl(h2, clamp(s2 * 1.15, 0.58, 0.88), 0.58),
    deep: hsl(h1, clamp(s1 * 0.7, 0.28, 0.55), 0.15),
  };
}

const cache = new Map<string, Palette>();

/** Palette d'une image déjà chargée (même origine), ou null si la lecture est refusée. */
export function paletteOf(img: HTMLImageElement, key = img.currentSrc, fallbackHue?: number): Palette | null {
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const n = 28;
    const c = document.createElement("canvas");
    c.width = n; c.height = n;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || !img.naturalWidth) return null;
    ctx.drawImage(img, 0, 0, n, n);
    const p = paletteFromPixels(ctx.getImageData(0, 0, n, n).data, fallbackHue);
    cache.set(key, p);
    return p;
  } catch {
    return null; // image d'une autre origine sans autorisation : couleurs par défaut
  }
}

/** Pose la palette en variables CSS (--pv, --pa, --pd) sur un élément. */
export function applyPalette(el: HTMLElement | null | undefined, p: Palette | null) {
  if (!el || !p) return;
  el.style.setProperty("--pv", p.vivid);
  el.style.setProperty("--pa", p.alt);
  el.style.setProperty("--pd", p.deep);
}

// ── Palette d'un portrait de membre (thème personnel) ────────────────────────

export interface PortraitPalette { primary: string; secondary: string; accent: string }

const toHex = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
};

/**
 * Trois couleurs caractéristiques d'un portrait (pixels RGBA, largeur `w`).
 * Le fond est estimé sur le pourtour de l'image puis écarté ; les gris, les noirs,
 * les blancs et les tons chair pèsent peu ; le centre compte plus que les bords.
 */
export function portraitPalette(data: ArrayLike<number>, w: number, h: number, fallbackHex = "#c9a84c"): PortraitPalette {
  // Fond : couleur la plus fréquente du pourtour (quantifiée sur 4 bits par canal).
  const edge = new Map<number, number>();
  const q = (i: number) => ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
  for (let x = 0; x < w; x++) for (const y of [0, 1, h - 2, h - 1]) {
    const i = (y * w + x) * 4; if (data[i + 3] > 128) edge.set(q(i), (edge.get(q(i)) ?? 0) + 1);
  }
  for (let y = 0; y < h; y++) for (const x of [0, 1, w - 2, w - 1]) {
    const i = (y * w + x) * 4; if (data[i + 3] > 128) edge.set(q(i), (edge.get(q(i)) ?? 0) + 1);
  }
  let bgKey = -1, bgN = 0;
  edge.forEach((n, k) => { if (n > bgN) { bgN = n; bgKey = k; } });
  const perimeter = 4 * (w + h);
  const hasBg = bgN > perimeter * 0.25;
  const bgR = ((bgKey >> 8) & 15) * 16 + 8, bgG = ((bgKey >> 4) & 15) * 16 + 8, bgB = (bgKey & 15) * 16 + 8;

  const N = 24;
  const score = new Array<number>(N).fill(0), sh = new Array<number>(N).fill(0), ss = new Array<number>(N).fill(0), sl = new Array<number>(N).fill(0);
  const vivid = new Array<number>(N).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (hasBg && Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB) < 54) continue;
    const [hh, s, l] = rgbToHsl(r, g, b);
    if (s < 0.18 || l < 0.1 || l > 0.93) continue;
    const skin = hh >= 8 && hh <= 45 && s < 0.7 && l > 0.35;
    const dx = x / w - 0.5, dy = y / h - 0.45;
    const centre = 1.25 - Math.min(1, Math.hypot(dx, dy) * 1.6);
    const wgt = s * s * (1 - Math.abs(l - 0.5) * 1.2) * (skin ? 0.15 : 1) * centre;
    const k = Math.floor(hh / (360 / N)) % N;
    score[k] += wgt; sh[k] += hh * wgt; ss[k] += s * wgt; sl[k] += l * wgt;
    vivid[k] += s * l > 0.3 ? wgt : 0;
  }
  const order = score.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]).map(([, k]) => k);
  const top = order[0];
  if (!score[top] || score[top] < 1e-3) {
    return { primary: fallbackHex, secondary: fallbackHex, accent: fallbackHex };
  }
  const dist = (a: number, b: number) => Math.min(Math.abs(a - b), N - Math.abs(a - b));
  const H = (k: number) => sh[k] / score[k], S = (k: number) => ss[k] / score[k], L = (k: number) => sl[k] / score[k];
  const second = order.find((k) => k !== top && score[k] > score[top] * 0.1 && dist(k, top) >= 3);
  const vividOrder = vivid.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]).map(([, k]) => k);
  const third = vividOrder.find((k) => vivid[k] > 0 && k !== top && k !== second && dist(k, top) >= 2 && (second === undefined || dist(k, second) >= 2));
  const c = (k: number, lo: number, hi: number) => toHex(H(k), clamp(S(k) * 1.1, 0.5, 0.9), clamp(L(k), lo, hi));
  const primary = c(top, 0.42, 0.58);
  const secondary = second !== undefined ? c(second, 0.4, 0.6) : toHex((H(top) + 150) % 360, clamp(S(top) * 0.6, 0.35, 0.6), 0.5);
  const accent = third !== undefined ? c(third, 0.55, 0.7) : toHex(H(top), clamp(S(top) * 1.2, 0.6, 0.95), 0.7);
  return { primary, secondary, accent };
}

/** Palette d'un portrait déjà chargé (image servie avec CORS), ou null. */
export function portraitPaletteOf(img: HTMLImageElement, fallbackHex?: string): PortraitPalette | null {
  try {
    const n = 48;
    const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
    const w = n, h = Math.max(8, Math.round(n * ratio));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || !img.naturalWidth) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return portraitPalette(ctx.getImageData(0, 0, w, h).data, w, h, fallbackHex);
  } catch {
    return null;
  }
}

/** Charge une image avec CORS puis en tire la palette (admin et repli public). */
export function loadPortraitPalette(src: string, fallbackHex?: string): Promise<PortraitPalette | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(portraitPaletteOf(img, fallbackHex));
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

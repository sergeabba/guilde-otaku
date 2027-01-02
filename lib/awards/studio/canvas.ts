// Rendu navigateur des affiches (studio provisoire et simulation) : aucune donnée ne quitte
// la page et le serveur n'est pas sollicité.
import { FORMATS, type FormatKey, type PosterModel } from "./model";
import { layoutPoster, type FontKey, type Measure, type Op } from "./layout";

const FONTS: Record<FontKey, { family: string; weight: number; asc: number; desc: number }> = {
  display: { family: "Dela Gothic One", weight: 400, asc: 1.16, desc: 0.288 },
  black: { family: "Barlow Condensed", weight: 900, asc: 1, desc: 0.2 },
  bold: { family: "Barlow Condensed", weight: 700, asc: 1, desc: 0.2 },
  body: { family: "Barlow", weight: 500, asc: 1, desc: 0.2 },
};
const css = (k: FontKey, size: number) => `${FONTS[k].weight} ${size}px "${FONTS[k].family}", sans-serif`;

async function loadFonts() {
  const job = Promise.all((Object.keys(FONTS) as FontKey[]).map((k) => document.fonts.load(css(k, 40), "ÉAà9").catch(() => [])));
  await Promise.race([job, new Promise((r) => setTimeout(r, 4000))]);
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadOne(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(null), 9000);
    image.crossOrigin = "anonymous";
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = () => { clearTimeout(timer); resolve(null); };
    image.src = src;
  });
}
/** Image distante sans autorisation CORS : on repasse par l'optimiseur du site (même origine). */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  let job = imageCache.get(src);
  if (!job) {
    job = loadOne(src).then((img) => img ?? (src.startsWith("https://") ? loadOne(`/_next/image?url=${encodeURIComponent(src)}&w=1200&q=90`) : null));
    imageCache.set(src, job);
    void job.then((img) => { if (!img) imageCache.delete(src); });
    if (imageCache.size > 60) imageCache.delete(imageCache.keys().next().value!);
  }
  return job;
}

/** Même géométrie que lib/awards/assets.ts (cover + point focal + zoom). */
export function coverSource(iw: number, ih: number, W: number, H: number, fx: number, fy: number, zoom: number) {
  const s = Math.max(W / iw, H / ih), bw = W / s, bh = H / s, z = Math.max(1, zoom);
  const cw = bw / z, ch = bh / z;
  const bl = (iw - bw) * (fx / 100), bt = (ih - bh) * (fy / 100);
  const ox = bl + (fx / 100) * bw, oy = bt + (fy / 100) * bh;
  return { sx: Math.min(iw - cw, Math.max(0, ox - (ox - bl) / z)), sy: Math.min(ih - ch, Math.max(0, oy - (oy - bt) / z)), sw: cw, sh: ch };
}
export function containBox(iw: number, ih: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(w / iw, h / ih);
  return { x: x + (w - iw * s) / 2, y: y + (h - ih * s) / 2, w: iw * s, h: ih * s };
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

function draw(ctx: CanvasRenderingContext2D, op: Op, images: Map<string, HTMLImageElement | null>) {
  ctx.save();
  switch (op.t) {
    case "rect":
      ctx.globalAlpha = op.opacity ?? 1;
      if (op.fill !== "none") { ctx.fillStyle = op.fill; ctx.fillRect(op.x, op.y, op.w, op.h); }
      if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = op.sw ?? 1; ctx.strokeRect(op.x, op.y, op.w, op.h); }
      break;
    case "poly":
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.beginPath();
      op.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = op.fill; ctx.fill();
      break;
    case "grad": {
      const g = op.dir === "v" ? ctx.createLinearGradient(0, op.y, 0, op.y + op.h) : ctx.createLinearGradient(op.x, 0, op.x + op.w, 0);
      for (const [at, color, a] of op.stops) g.addColorStop(at, rgba(color, a));
      ctx.fillStyle = g; ctx.fillRect(op.x, op.y, op.w, op.h);
      break;
    }
    case "dots":
      ctx.globalAlpha = op.opacity; ctx.fillStyle = op.fill; ctx.beginPath();
      for (let y = op.y + op.step / 2; y < op.y + op.h; y += op.step) for (let x = op.x + op.step / 2; x < op.x + op.w; x += op.step) { ctx.moveTo(x + op.r, y); ctx.arc(x, y, op.r, 0, Math.PI * 2); }
      ctx.fill();
      break;
    case "ring":
      ctx.globalAlpha = op.opacity; ctx.strokeStyle = op.stroke; ctx.lineWidth = op.sw;
      ctx.beginPath(); ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2); ctx.stroke();
      break;
    case "img": {
      const img = images.get(op.src);
      if (!img) break;
      const iw = img.naturalWidth || op.w, ih = img.naturalHeight || op.h;
      ctx.imageSmoothingQuality = "high";
      if (op.fit === "contain") { const b = containBox(iw, ih, op.x, op.y, op.w, op.h); ctx.drawImage(img, b.x, b.y, b.w, b.h); }
      else { const s = coverSource(iw, ih, op.w, op.h, op.fx, op.fy, op.zoom); ctx.drawImage(img, s.sx, s.sy, s.sw, s.sh, op.x, op.y, op.w, op.h); }
      break;
    }
    case "text": {
      const f = FONTS[op.font];
      ctx.font = css(op.font, op.size);
      ctx.fillStyle = op.color;
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      // Même boîte de ligne que le rendu serveur (hauteur = taille de police).
      const baseline = op.y + (op.size - (f.asc + f.desc) * op.size) / 2 + f.asc * op.size;
      const width = measureWith(ctx)(op.value, op.font, op.size, op.spacing);
      let x = op.align === "center" ? op.x + (op.w - width) / 2 : op.align === "right" ? op.x + op.w - width : op.x;
      ctx.font = css(op.font, op.size);
      if (!op.spacing) ctx.fillText(op.value, x, baseline);
      else for (const ch of op.value) { ctx.fillText(ch, x, baseline); x += ctx.measureText(ch).width + op.spacing; }
      break;
    }
  }
  ctx.restore();
}

const measureWith = (ctx: CanvasRenderingContext2D): Measure => (value, font, size, spacing) => {
  ctx.font = css(font, size);
  if (!spacing) return ctx.measureText(value).width;
  let w = 0;
  for (const ch of value) w += ctx.measureText(ch).width + spacing;
  return Math.max(0, w - spacing);
};

export interface Rendered { canvas: HTMLCanvasElement; missing: number }

/** Affiche dessinée à la taille `width` × proportion du format (aperçu ou export natif). */
export async function renderToCanvas(model: PosterModel, format: FormatKey, width?: number): Promise<Rendered> {
  const [fw, fh] = FORMATS[format];
  const W = Math.round(width ?? fw), H = Math.round((W * fh) / fw);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");
  await loadFonts();
  const ops = layoutPoster(model, W, H, measureWith(ctx));
  const images = new Map<string, HTMLImageElement | null>();
  let missing = 0;
  await Promise.all([...new Set(ops.flatMap((o) => (o.t === "img" ? [o.src] : [])))].map(async (src) => {
    const img = await loadImage(src);
    images.set(src, img);
    if (!img) missing++;
  }));
  // Une image indisponible ne laisse jamais un cadre muet.
  for (const op of ops) {
    draw(ctx, op, images);
    if (op.t === "img" && op.media && !images.get(op.src)) {
      const size = Math.max(10, Math.min(28, op.w / 10));
      draw(ctx, { t: "text", value: "IMAGE INDISPONIBLE", x: op.x, y: op.y + op.h / 2, w: op.w, size, font: "bold", color: "#8d8a92", align: "center", spacing: 1 }, images);
    }
  }
  return { canvas, missing };
}

/** File d'attente : au plus deux rendus à la fois (aperçus et exports HD). */
let running = 0;
const waiting: (() => void)[] = [];
export async function queued<T>(job: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((r) => waiting.push(r));
  running++;
  try { return await job(); }
  finally { running--; waiting.shift()?.(); }
}

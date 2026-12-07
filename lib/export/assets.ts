// Chargement et contrôle des images d'un export (portraits, détourages, logos, jaquettes).
// Les fichiers du site sont lus sur le disque (public/) : aucune requête du serveur vers
// lui-même, donc rien ne dépend de la protection Vercel, d'un démarrage à froid ou de
// l'optimiseur d'images. Les images distantes (stockage Supabase, jaquettes) sont
// téléchargées directement avec un nouvel essai. Toute image présente dans les données
// et illisible lève une erreur explicite : un export n'est jamais « réussi » sans elle.
import { readFile } from "node:fs/promises";
import { join, normalize, sep } from "node:path";
import sharp from "sharp";

export class ExportAssetError extends Error {
  constructor(public label: string, public src: string, public reason: string) {
    super(`${label} : ${reason} (${src})`);
  }
}

const PUBLIC = join(process.cwd(), "public");
const REMOTE_HOSTS = [/\.supabase\.(co|in)$/, /^image\.tmdb\.org$/, /^s4\.anilist\.co$/, /^uploads\.mangadex\.org$/, /^i\.scdn\.co$/, /^is\d-ssl\.mzstatic\.com$/, /^i\.ytimg\.com$/];

async function fetchImage(url: string): Promise<Buffer> {
  let last = "réponse vide";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,*/*" }, signal: AbortSignal.timeout(12000), redirect: "follow" });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok) { last = `HTTP ${res.status}`; continue; }
      if (!type.startsWith("image/")) { last = `contenu ${type || "inconnu"} au lieu d'une image (page de connexion ou d'erreur)`; continue; }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 15_000_000) throw new Error("image de plus de 15 Mo");
      return buf;
    } catch (e) {
      last = (e as Error).name === "TimeoutError" ? "délai dépassé" : (e as Error).message;
    }
  }
  throw new Error(last);
}

const rawCache = new Map<string, Promise<Buffer>>();

/** Octets bruts d'une image du site ou d'un hôte autorisé. */
export function loadRaw(src: string, origin: string, label: string): Promise<Buffer> {
  const key = src;
  let job = rawCache.get(key);
  if (!job) {
    job = (async () => {
      if (src.startsWith("/")) {
        const path = normalize(join(PUBLIC, decodeURIComponent(src.split("?")[0])));
        if (!path.startsWith(PUBLIC + sep)) throw new ExportAssetError(label, src, "chemin refusé");
        try { return await readFile(path); } catch { /* fichier absent du paquet : on passe par le site */ }
        try { return await fetchImage(origin + src); } catch (e) { throw new ExportAssetError(label, src, `introuvable sur le disque et sur le site (${(e as Error).message})`); }
      }
      let host = "";
      try { host = new URL(src).hostname; } catch { throw new ExportAssetError(label, src, "adresse invalide"); }
      if (!src.startsWith("https://") || !REMOTE_HOSTS.some((r) => r.test(host))) throw new ExportAssetError(label, src, `hôte non autorisé (${host})`);
      try { return await fetchImage(src); } catch (e) { throw new ExportAssetError(label, src, (e as Error).message); }
    })();
    rawCache.set(key, job);
    job.catch(() => rawCache.delete(key));
    // Petit cache de processus : les fichiers du site ne changent pas entre deux exports.
    if (rawCache.size > 80) rawCache.delete(rawCache.keys().next().value!);
  }
  return job;
}

export interface Img { src: string; w: number; h: number }
export interface Focus { x: number; y: number; z?: number }

/** Image décodée et orientée (EXIF), avec ses dimensions ; erreur explicite si illisible. */
export async function decoded(src: string, origin: string, label: string): Promise<{ buf: Buffer; w: number; h: number; alpha: boolean }> {
  const raw = await loadRaw(src, origin, label);
  try {
    const { data, info } = await sharp(raw).rotate().toBuffer({ resolveWithObject: true });
    if (info.width < 8 || info.height < 8) throw new Error("image vide");
    return { buf: data, w: info.width, h: info.height, alpha: info.channels === 4 };
  } catch (e) {
    throw new ExportAssetError(label, src, `image illisible (${(e as Error).message})`);
  }
}

const toData = (buf: Buffer, type: "png" | "jpeg") => `data:image/${type};base64,${buf.toString("base64")}`;

/**
 * Recadre une image pour une case W × H exactement comme le site (object-fit: cover et
 * object-position = point focal de l'admin), puis la réduit à la taille utile × échelle.
 */
export async function cover(img: { buf: Buffer; w: number; h: number; alpha: boolean }, W: number, H: number, focus: Focus, scale: number): Promise<Img> {
  // Même géométrie que le site : object-fit: cover + object-position, puis zoom autour du point focal.
  const s = Math.max(W / img.w, H / img.h);
  const bw = W / s, bh = H / s; // zone visible sans zoom (pixels source)
  const z = Math.max(1, focus.z ?? 1);
  const cw = Math.max(8, Math.min(img.w, Math.round(bw / z))), ch = Math.max(8, Math.min(img.h, Math.round(bh / z)));
  const bl = (img.w - bw) * (focus.x / 100), bt = (img.h - bh) * (focus.y / 100);
  const ox = bl + (focus.x / 100) * bw, oy = bt + (focus.y / 100) * bh; // origine du zoom (CSS transform-origin)
  const left = Math.round(Math.min(img.w - cw, Math.max(0, ox - (ox - bl) / z))), top = Math.round(Math.min(img.h - ch, Math.max(0, oy - (oy - bt) / z)));
  const outW = Math.min(cw, Math.round(W * scale)), outH = Math.round((outW * ch) / cw);
  let p = sharp(img.buf).extract({ left, top, width: cw, height: ch }).resize(outW, outH, { kernel: "lanczos3" });
  p = img.alpha ? p.png({ compressionLevel: 8 }) : p.jpeg({ quality: 90, chromaSubsampling: "4:4:4" });
  return { src: toData(await p.toBuffer(), img.alpha ? "png" : "jpeg"), w: W, h: H };
}

/** Image entière réduite à une largeur maximale (détourages, logos, jaquettes). */
export async function whole(img: { buf: Buffer; w: number; h: number; alpha: boolean }, maxW: number): Promise<Img> {
  const w = Math.min(img.w, Math.round(maxW)), h = Math.round((w * img.h) / img.w);
  let p = sharp(img.buf).resize(w, h, { kernel: "lanczos3" });
  p = img.alpha ? p.png({ compressionLevel: 8 }) : p.jpeg({ quality: 90 });
  return { src: toData(await p.toBuffer(), img.alpha ? "png" : "jpeg"), w: img.w, h: img.h };
}

export const parseFocus = (pos: string): Focus => {
  const m = /(-?[\d.]+)%\s+(-?[\d.]+)%/.exec(pos);
  return m ? { x: Math.max(0, Math.min(100, +m[1])), y: Math.max(0, Math.min(100, +m[2])) } : { x: 50, y: 20 };
};

/**
 * Point focal automatique (zone la plus saillante, stratégie « attention » de sharp) pour une
 * case W × H. Sert seulement quand l'admin n'a pas cadré le portrait : il garde la main.
 */
export async function attentionFocus(img: { buf: Buffer; w: number; h: number }, W: number, H: number): Promise<Focus> {
  const s = Math.max(W / img.w, H / img.h);
  const k = 320 / Math.max(W, H);
  const tw = Math.max(8, Math.round(W * k)), th = Math.max(8, Math.round(H * k));
  const sw = Math.round(img.w * s * k), sh = Math.round(img.h * s * k);
  const { info } = await sharp(img.buf).resize(tw, th, { fit: "cover", position: sharp.strategy.attention }).toBuffer({ resolveWithObject: true });
  const offL = -((info as { cropOffsetLeft?: number }).cropOffsetLeft ?? 0), offT = -((info as { cropOffsetTop?: number }).cropOffsetTop ?? 0);
  const fx = sw > tw ? (100 * offL) / (sw - tw) : 50, fy = sh > th ? (100 * offT) / (sh - th) : 50;
  return { x: Math.max(0, Math.min(100, fx)), y: Math.max(0, Math.min(100, fy)) };
}

/**
 * Trame de manga : l'image passe en noir et blanc imprimé. Les noirs restent pleins, les
 * demi-teintes deviennent des points dont la taille suit la valeur (trame à 45°), les clairs
 * restent blancs. La trame suit donc le dessin au lieu d'être un motif posé par-dessus.
 */
export async function screentone(src: string, opts: { cell?: number; black?: number; white?: number; paper?: [number, number, number] } = {}): Promise<string> {
  const buf = Buffer.from(src.split(",")[1], "base64");
  const { data, info } = await sharp(buf).flatten({ background: "#ffffff" }).grayscale().normalise().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const cell = opts.cell ?? Math.max(5, Math.round(w / 150));
  const black = opts.black ?? 58, white = opts.white ?? 214;
  const [pr, pg, pb] = opts.paper ?? [255, 253, 248];
  const out = Buffer.alloc(w * h * 3);
  const c = Math.SQRT1_2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const L = data[y * w + x];
    let ink: boolean;
    if (L <= black) ink = true;
    else if (L >= white) ink = false;
    else {
      // Grille tournée de 45° ; rayon du point proportionnel à la densité voulue.
      const u = (x + y) * c, v = (x - y) * c;
      const du = (((u % cell) + cell) % cell) - cell / 2, dv = (((v % cell) + cell) % cell) - cell / 2;
      const dens = (white - L) / (white - black);
      ink = Math.hypot(du, dv) < cell * 0.56 * Math.sqrt(dens);
    }
    const i = (y * w + x) * 3;
    if (ink) { out[i] = 13; out[i + 1] = 12; out[i + 2] = 16; } else { out[i] = pr; out[i + 1] = pg; out[i + 2] = pb; }
  }
  const png = await sharp(out, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 8, palette: true }).toBuffer();
  return toData(png, "png");
}

/** Photo en noir et blanc d'imprimerie (gris contrasté, sans trame) : le réel dans une planche. */
export async function newsprint(src: string): Promise<string> {
  const buf = Buffer.from(src.split(",")[1], "base64");
  const out = await sharp(buf).grayscale().normalise().linear(1.15, -12).jpeg({ quality: 88 }).toBuffer();
  return toData(out, "jpeg");
}

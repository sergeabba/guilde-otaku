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

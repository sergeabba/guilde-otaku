// Palette du portrait anime calculée sur le serveur (module serveur, sharp).
// Mise en cache une journée par adresse de portrait : un nouveau portrait (nouvelle
// adresse, l'admin horodate chaque envoi) donne automatiquement une nouvelle palette,
// sans recalcul à chaque visite. Un thème verrouillé dans l'admin reste prioritaire.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { portraitPalette } from "./palette";
import type { AutoPalette } from "./member-theme";

const REMOTE_OK = /^https:\/\/[\w-]+\.supabase\.(co|in)\/storage\/v1\/object\/public\//;

async function load(src: string): Promise<Buffer | null> {
  if (src.startsWith("/")) {
    const path = decodeURIComponent(src.split(/[?#]/)[0]);
    if (path.includes("..")) return null;
    return readFile(join(process.cwd(), "public", path)).catch(() => null);
  }
  if (!REMOTE_OK.test(src)) return null;
  try {
    const r = await fetch(src, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 15_000_000 ? null : buf;
  } catch { return null; }
}

async function make(src: string): Promise<AutoPalette | null> {
  const buf = await load(src);
  if (!buf) return null;
  try {
    const { data, info } = await sharp(buf).resize({ width: 48, withoutEnlargement: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const p = portraitPalette(data, info.width, info.height);
    return { src, ...p };
  } catch { return null; }
}

/** Palette caractéristique du portrait, ou null s'il est introuvable. */
export const portraitAutoPalette = (src: string | null | undefined): Promise<AutoPalette | null> =>
  src ? unstable_cache(() => make(src), ["portrait-palette-v1", src], { revalidate: 86_400 })() : Promise.resolve(null);

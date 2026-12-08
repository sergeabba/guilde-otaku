// Tonalité d'un logo (lecture seule, module serveur) : un logo clair (lettres blanches) se
// perd sur une matière claire, il est alors posé sur une plaque d'encre ; un logo sombre
// garde un fond papier. Mesure faite sur les pixels opaques du fichier de public/.
import { join, normalize, sep } from "node:path";
import sharp from "sharp";

export type LogoTone = "light" | "dark" | "mixed" | null;

const PUBLIC = join(process.cwd(), "public");
const cache = new Map<string, Promise<LogoTone>>();

async function measure(src: string): Promise<LogoTone> {
  const path = normalize(join(PUBLIC, decodeURIComponent(src.split("?")[0])));
  if (!path.startsWith(PUBLIC + sep)) return null;
  const { data, info } = await sharp(path).ensureAlpha().resize(96, 96, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
  let n = 0, light = 0, dark = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 140) continue;
    const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    n++; if (l > 190) light++; else if (l < 90) dark++;
  }
  if (!n) return null;
  if (light / n > 0.45) return "light";
  if (dark / n > 0.45) return "dark";
  return "mixed";
}

/** Logo local uniquement (les logos du site sont dans public/) ; distant ou illisible : null. */
export function logoTone(src: string | null): Promise<LogoTone> {
  if (!src || !src.startsWith("/")) return Promise.resolve(null);
  if (!cache.has(src)) cache.set(src, measure(src).catch(() => null));
  return cache.get(src)!;
}

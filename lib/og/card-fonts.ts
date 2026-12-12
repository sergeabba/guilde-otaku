// Polices des cartes de collection. Chaque police n'est lue que si la carte l'utilise.
// Avant d'écrire un texte, on vérifie que la police a tous ses caractères : sinon on prend la
// police de repli déclarée (FONT_FALLBACK) et on le signale (en-tête X-Card-Font-Fallback,
// studio de téléchargement). Aucune substitution silencieuse.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { FONT_FALLBACK, FONT_INFO, type CardFont } from "../card/design";
import { loadDisplayFont, loadFonts } from "./member-art";

type SatoriFont = { name: string; data: Buffer; weight: 400 | 500 | 700 | 900; style: "normal" };

const files = new Map<string, Promise<Buffer>>();
const read = (file: string) => {
  let p = files.get(file);
  if (!p) { p = readFile(join(process.cwd(), "assets/fonts/card", file)); files.set(file, p); p.catch(() => files.delete(file)); }
  return p;
};

let coverage: Promise<Record<string, [number, number][]>> | null = null;
const loadCoverage = () => (coverage ??= readFile(join(process.cwd(), "assets/fonts/card/coverage.json"), "utf8").then((t) => JSON.parse(t)));

/** Vrai si la police a un glyphe pour chaque caractère du texte. Barlow et Dela : latin étendu complet. */
export async function covers(font: CardFont, text: string): Promise<boolean> {
  const file = FONT_INFO[font].file;
  const chars = [...new Set([...text])].map((c) => c.codePointAt(0)!).filter((c) => c > 0x20);
  if (!file) return chars.every((c) => c < 0x250 || (c >= 0x2000 && c <= 0x206f) || c === 0x20ac);
  const ranges: [number, number][] = (await loadCoverage())[file] ?? [];
  return chars.every((c) => ranges.some(([a, b]) => c >= a && c <= b));
}

export interface FontChoice { font: CardFont; fallbackFrom?: CardFont }

/** Police demandée si elle couvre le texte, sinon sa police de repli (signalée). */
export async function pickFont(font: CardFont, text: string): Promise<FontChoice> {
  if (await covers(font, text)) return { font };
  const fb = FONT_FALLBACK[font];
  return { font: (await covers(fb, text)) ? fb : "barlow", fallbackFrom: font };
}

/** Données Satori des polices demandées (Barlow et Dela Gothic One toujours présents pour l'interface). */
export async function cardFontData(fonts: CardFont[]): Promise<SatoriFont[]> {
  const [base, display] = await Promise.all([loadFonts(), loadDisplayFont()]);
  const extra = await Promise.all([...new Set(fonts)].filter((f) => FONT_INFO[f].file).map(async (f) => ({
    name: FONT_INFO[f].family, data: await read(FONT_INFO[f].file!), weight: 400 as const, style: "normal" as const,
  })));
  return [...base, ...display, ...extra];
}

/** Famille CSS et graisse à utiliser dans la composition. */
export const fontCss = (f: CardFont) => ({ fontFamily: FONT_INFO[f].family, fontWeight: f === "barlow" ? 900 : 400 });

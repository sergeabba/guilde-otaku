// Mesure exacte du texte avec les largeurs de glyphes des polices d'export (tables cmap et
// hmtx). Sert à choisir une taille qui fait tenir un nom ou une bio sans la couper.
import { readFileSync } from "node:fs";
import { join } from "node:path";

interface Metrics { upm: number; adv: Map<number, number>; fallback: number }
const cache = new Map<string, Metrics>();

function parse(file: string): Metrics {
  const b = readFileSync(join(process.cwd(), "assets/fonts/export", `${file}.ttf`));
  const n = b.readUInt16BE(4);
  const tables: Record<string, number> = {};
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; tables[b.toString("latin1", o, o + 4)] = b.readUInt32BE(o + 8); }
  const upm = b.readUInt16BE(tables.head + 18);
  const nHM = b.readUInt16BE(tables.hhea + 34);
  const advOf = (g: number) => b.readUInt16BE(tables.hmtx + 4 * Math.min(g, nHM - 1));
  const adv = new Map<number, number>();
  const cmap = tables.cmap, nSub = b.readUInt16BE(cmap + 2);
  for (let i = 0; i < nSub; i++) {
    const off = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4), fmt = b.readUInt16BE(off);
    if (fmt === 4) {
      const segX2 = b.readUInt16BE(off + 6), ends = off + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = b.readUInt16BE(ends + s * 2), start = b.readUInt16BE(starts + s * 2), delta = b.readInt16BE(deltas + s * 2), ro = b.readUInt16BE(ranges + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (ro === 0) g = (c + delta) & 0xffff;
          else { const gi = ranges + s * 2 + ro + (c - start) * 2; g = b.readUInt16BE(gi); if (g) g = (g + delta) & 0xffff; }
          if (g) adv.set(c, advOf(g));
        }
      }
    } else if (fmt === 12) {
      const groups = b.readUInt32BE(off + 12);
      for (let gI = 0; gI < groups; gI++) {
        const go = off + 16 + gI * 12, s = b.readUInt32BE(go), e = b.readUInt32BE(go + 4), g0 = b.readUInt32BE(go + 8);
        for (let c = s; c <= e && c - s < 5000; c++) adv.set(c, advOf(g0 + c - s));
      }
    }
  }
  return { upm, adv, fallback: adv.get(0x6e) ?? upm / 2 };
}

const metrics = (file: string) => { let m = cache.get(file); if (!m) { m = parse(file); cache.set(file, m); } return m; };

/** Largeur d'un texte (une ligne) en px. */
export function textWidth(text: string, file: string, size: number, letterSpacing = 0): number {
  const m = metrics(file);
  let u = 0;
  for (const ch of text) u += m.adv.get(ch.codePointAt(0)!) ?? m.fallback;
  return (u / m.upm) * size + letterSpacing * Math.max(0, [...text].length - 1);
}

/** Nombre de lignes après retour à la ligne glouton (comme le moteur de rendu). */
export function lineCount(text: string, file: string, size: number, maxWidth: number, letterSpacing = 0): number {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  let lines = 1, cur = 0;
  const space = textWidth(" ", file, size, letterSpacing);
  for (const w of words) {
    const ww = textWidth(w, file, size, letterSpacing);
    if (cur === 0) { cur = ww; if (ww > maxWidth) lines += Math.floor(ww / maxWidth); continue; }
    if (cur + space + ww <= maxWidth) cur += space + ww;
    else { lines++; cur = ww; }
  }
  return lines;
}

/** Plus grande taille (entre min et max) qui fait tenir le texte en maxLines lignes de maxWidth. */
export function fitSize(text: string, file: string, opts: { max: number; min: number; width: number; lines?: number; letterSpacing?: number; upper?: boolean }): number {
  const t = opts.upper ? text.toUpperCase() : text;
  for (let s = opts.max; s > opts.min; s -= 1) {
    const ls = opts.letterSpacing ? (opts.letterSpacing * s) : 0;
    if (lineCount(t, file, s, opts.width * 0.97, ls) <= (opts.lines ?? 1)) return s;
  }
  return opts.min;
}

/** Taille d'un paragraphe pour tenir dans une boîte W × H (interlignage lh). */
export function fitBlock(text: string, file: string, opts: { max: number; min: number; width: number; height: number; lh: number }): number {
  for (let s = opts.max; s > opts.min; s -= 0.5) {
    if (lineCount(text, file, s, opts.width * 0.96) * s * opts.lh <= opts.height) return s;
  }
  return opts.min;
}

/** Hauteur d'un paragraphe (pour empiler des blocs sans chevauchement). */
export const blockHeight = (text: string, file: string, size: number, width: number, lh: number) => lineCount(text, file, size, width * 0.96) * size * lh;

// Largeur réelle des textes côté serveur, lue dans les tables des polices du site (cmap, hmtx),
// pour composer les affiches comme le fait le navigateur avec measureText.
import type { FontKey, Measure } from "./layout";

interface Face { adv: (code: number) => number; upm: number }

function parse(buf: Buffer): Face {
  const tables: Record<string, number> = {};
  for (let i = 0; i < buf.readUInt16BE(4); i++) tables[buf.toString("latin1", 12 + i * 16, 16 + i * 16)] = buf.readUInt32BE(20 + i * 16);
  const upm = buf.readUInt16BE(tables.head + 18);
  const count = buf.readUInt16BE(tables.hhea + 34);
  const width = (g: number) => buf.readUInt16BE(tables.hmtx + Math.min(g, count - 1) * 4);
  const cmap = tables.cmap;
  let sub = 0;
  for (let i = 0; i < buf.readUInt16BE(cmap + 2); i++) {
    const off = cmap + buf.readUInt32BE(cmap + 8 + i * 8);
    if (buf.readUInt16BE(off) === 4) { sub = off; break; }
  }
  const segX2 = buf.readUInt16BE(sub + 6);
  const glyph = (code: number) => {
    for (let s = 0; s < segX2; s += 2) {
      if (code > buf.readUInt16BE(sub + 14 + s)) continue;
      const start = buf.readUInt16BE(sub + 16 + segX2 + s);
      if (code < start) return 0;
      const delta = buf.readUInt16BE(sub + 16 + segX2 * 2 + s);
      const rangeAt = sub + 16 + segX2 * 3 + s, range = buf.readUInt16BE(rangeAt);
      if (!range) return (code + delta) & 0xffff;
      const g = buf.readUInt16BE(rangeAt + range + (code - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const cache = new Map<number, number>();
  return {
    upm,
    adv(code) {
      let w = cache.get(code);
      if (w === undefined) { const g = glyph(code); w = g ? width(g) : upm * 0.6; cache.set(code, w); }
      return w;
    },
  };
}

export function fontMeasure(files: Record<FontKey, Buffer>): Measure {
  const faces = Object.fromEntries(Object.entries(files).map(([k, b]) => [k, parse(b)])) as Record<FontKey, Face>;
  return (value, font, size, spacing) => {
    const f = faces[font];
    let w = 0, n = 0;
    for (const ch of value) { w += f.adv(ch.codePointAt(0)!); n++; }
    return (w / f.upm) * size + spacing * Math.max(0, n - 1);
  };
}

// Composition des affiches : une liste d'opérations de dessin en pixels absolus, dessinée à
// l'identique par le studio (Canvas) et par le serveur (next/og). Aucun texte n'est coupé :
// les noms sont mis à la ligne puis réduits jusqu'à tenir. Les jaquettes sont montrées entières.
import { sealColors, sealSvg } from "../seal";
import { FORMATS, STATUS_TEXT, type Media, type PosterModel, type Place, type PosterStyle } from "./model";

export type FontKey = "display" | "black" | "bold" | "body";
export type Measure = (value: string, font: FontKey, size: number, spacing: number) => number;
export interface Box { x: number; y: number; w: number; h: number }

export type Op =
  | ({ t: "rect"; fill: string; opacity?: number; stroke?: string; sw?: number } & Box)
  | { t: "poly"; points: [number, number][]; fill: string; opacity?: number; stroke?: string; sw?: number }
  | ({ t: "grad"; stops: [number, string, number][]; dir: "v" | "h" } & Box)
  | ({ t: "dots"; step: number; r: number; fill: string; opacity: number } & Box)
  | { t: "ring"; cx: number; cy: number; r: number; stroke: string; sw: number; opacity: number }
  | ({ t: "img"; src: string; fit: "cover" | "contain"; fx: number; fy: number; zoom: number; media?: boolean } & Box)
  | { t: "text"; value: string; x: number; y: number; w: number; size: number; font: FontKey; color: string; align: "left" | "center" | "right"; spacing: number };

export interface Theme {
  bg: string; paper: string; accent: string; accent2: string; dim: string; panel: string; plate: string; plateInk: string; nameInk: string;
}
export const THEMES: Record<PosterStyle, Theme> = {
  prestige: { bg: "#0b0a0c", paper: "#f3ecdb", accent: "#d9b66a", accent2: "#8d7038", dim: "#b3a88f", panel: "#17151a", plate: "#d9b66a", plateInk: "#14110b", nameInk: "#f7f0de" },
  manga: { bg: "#efe7d4", paper: "#fff9ea", accent: "#d6331f", accent2: "#141216", dim: "#4f4a44", panel: "#141216", plate: "#141216", plateInk: "#fff6e4", nameInk: "#fff9ea" },
  cinematic: { bg: "#070c17", paper: "#eef2f7", accent: "#d8bb7c", accent2: "#9fb0c6", dim: "#a8b6c9", panel: "#121c2d", plate: "#121c2d", plateInk: "#eef2f7", nameInk: "#f4f7fb" },
  duo: { bg: "#24101f", paper: "#fff0e6", accent: "#e4bd74", accent2: "#f0a9b4", dim: "#dcbcc4", panel: "#3a1a30", plate: "#6d2540", plateInk: "#fff0e6", nameInk: "#fff3ea" },
};
const METAL = ["#e7bb52", "#cfd8e4", "#c4814f"];
const METAL_NAME = ["OR", "ARGENT", "BRONZE"];

interface Ctx { ops: Op[]; W: number; H: number; u: number; M: number; theme: Theme; style: PosterStyle; measure: Measure; wide: boolean; tall: boolean; model: PosterModel }

const rect = (c: Ctx, x: number, y: number, w: number, h: number, fill: string, extra: { opacity?: number; stroke?: string; sw?: number } = {}) => { c.ops.push({ t: "rect", x, y, w, h, fill, ...extra }); };
const poly = (c: Ctx, points: [number, number][], fill: string, opacity?: number) => { c.ops.push({ t: "poly", points, fill, opacity }); };

/* ---------- Texte ---------- */

function wrap(c: Ctx, value: string, font: FontKey, size: number, spacing: number, maxW: number): string[] | null {
  const lines: string[] = [];
  let line = "";
  for (const word of value.replace(/« /g, "«\u00a0").replace(/ ([»:!?;])/g, "\u00a0$1").split(/ +/).filter(Boolean)) {
    if (c.measure(word, font, size, spacing) > maxW) return null;
    const next = line ? `${line} ${word}` : word;
    if (c.measure(next, font, size, spacing) <= maxW) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

export interface Fitted { size: number; lines: string[]; lh: number; h: number }
/** Plus grande taille qui tient en `maxLines` lignes dans `maxW` × `maxH`, sans jamais couper. */
export function fitText(c: Pick<Ctx, "measure">, value: string, font: FontKey, maxW: number, maxSize: number, maxLines: number, maxH = Infinity, spacing = 0): Fitted {
  const lh = font === "display" ? 1.12 : 0.98;
  for (let size = Math.round(maxSize); size > 4; size = Math.floor(size * 0.93)) {
    const lines = wrap(c as Ctx, value, font, size, spacing, maxW);
    if (lines && lines.length <= maxLines && lines.length * size * lh <= maxH) return { size, lines, lh: size * lh, h: lines.length * size * lh };
  }
  const size = Math.max(5, Math.min(maxSize, (maxW / Math.max(1, c.measure(value, font, 100, spacing))) * 100));
  return { size, lines: [value], lh: size * lh, h: size * lh };
}

function label(c: Ctx, value: string, x: number, y: number, w: number, size: number, color: string, opt: { font?: FontKey; align?: "left" | "center" | "right"; spacing?: number } = {}) {
  const font = opt.font ?? "bold", spacing = opt.spacing ?? 0;
  const natural = c.measure(value, font, size, spacing);
  const k = natural > w ? w / natural : 1;
  c.ops.push({ t: "text", value, x, y, w, size: Math.floor(size * k * 10) / 10, font, color, align: opt.align ?? "left", spacing: spacing * k });
  return size * 1.05;
}

function block(c: Ctx, f: Fitted, x: number, y: number, w: number, font: FontKey, color: string, align: "left" | "center" | "right" = "left", spacing = 0) {
  f.lines.forEach((value, i) => c.ops.push({ t: "text", value, x, y: y + i * f.lh, w, size: f.size, font, color, align, spacing }));
  return f.h;
}

/* ---------- Visuels ---------- */

function sealAt(c: Ctx, x: number, y: number, size: number) {
  const gold = /ballon/i.test(c.model.category) || c.style !== "manga";
  const svg = sealSvg(sealColors(c.style === "manga" ? c.theme.accent : c.style === "duo" ? "#8d2d4e" : c.style === "cinematic" ? "#1f3a63" : "#7a5c22", gold ? "gold" : "ivory"), true);
  c.ops.push({ t: "img", src: `data:image/svg+xml;base64,${btoa(svg)}`, fit: "contain", fx: 50, fy: 50, zoom: 1, x, y, w: size, h: size });
  const s = size * 34 / 208;
  c.ops.push({ t: "text", value: "GO", x, y: y + size * 100 / 208 - s * 0.62, w: size, size: s, font: "display", color: "#ffffff", align: "center", spacing: 0 });
}

/** Cadre d'une image, propre à chaque direction artistique. */
function frame(c: Ctx, b: Box, tone: string, first: boolean) {
  const { u, theme } = c;
  if (c.style === "prestige") {
    rect(c, b.x - 12 * u, b.y - 12 * u, b.w + 24 * u, b.h + 24 * u, theme.bg, { stroke: tone, sw: (first ? 3 : 2) * u });
    rect(c, b.x - 3 * u, b.y - 3 * u, b.w + 6 * u, b.h + 6 * u, theme.panel, { stroke: theme.accent2, sw: u });
  } else if (c.style === "manga") {
    rect(c, b.x + 14 * u, b.y + 14 * u, b.w + 6 * u, b.h + 6 * u, first ? theme.accent : tone);
    rect(c, b.x - 7 * u, b.y - 7 * u, b.w + 14 * u, b.h + 14 * u, theme.accent2);
    rect(c, b.x, b.y, b.w, b.h, theme.paper);
  } else if (c.style === "cinematic") {
    rect(c, b.x - 8 * u, b.y - 8 * u, b.w + 16 * u, b.h + 16 * u, theme.panel, { stroke: tone, sw: (first ? 2.5 : 1.5) * u });
  } else {
    rect(c, b.x - 10 * u, b.y - 10 * u, b.w + 20 * u, b.h + 20 * u, theme.paper);
    rect(c, b.x - 2 * u, b.y - 2 * u, b.w + 4 * u, b.h + 4 * u, theme.panel, { stroke: tone, sw: 3 * u });
  }
}

function plate(c: Ctx, b: Box, tone: string) {
  const { u, theme } = c;
  rect(c, b.x, b.y, b.w, b.h, theme.panel);
  for (let i = 1; i <= 5; i++) c.ops.push({ t: "ring", cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: (Math.min(b.w, b.h) / 2) * (i / 5) * 0.96, stroke: tone, sw: 1.5 * u, opacity: 0.35 - i * 0.04 });
  const size = Math.min(b.w, b.h) * 0.7;
  sealAt(c, b.x + (b.w - size) / 2, b.y + (b.h - size) / 2, size);
}

/** Rectangle 2:3 le plus grand possible, centré dans la zone. */
export function cover23(b: Box): Box {
  const w = Math.min(b.w, (b.h * 2) / 3), h = (w * 3) / 2;
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}

/**
 * Place les images d'un ou plusieurs lauréats dans une zone : le découpage retenu est celui
 * dont les cases sont les plus proches d'un portrait (visages jamais écrasés).
 */
function gallery(c: Ctx, media: Media[], area: Box, tone: string, first: boolean, sit = false) {
  const { u } = c;
  if (!media.length) {
    const w = Math.min(area.w, area.h * 1.2);
    const b = { x: area.x + (area.w - w) / 2, y: area.y, w, h: area.h };
    frame(c, b, tone, first);
    plate(c, b, tone);
    return;
  }
  const list = media.slice(0, 6), n = list.length;
  const covers = list.every((m) => m.kind === "cover");
  const ideal = covers ? 2 / 3 : 0.86;
  const gap = 30 * u;
  let best = { cols: 1, score: Infinity };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (area.w - (cols - 1) * gap) / cols, ch = (area.h - (rows - 1) * gap) / rows;
    const score = Math.abs(Math.log((cw / ch) / ideal)) + (cols * rows - n) * 0.4;
    if (score < best.score) best = { cols, score };
  }
  const cols = best.cols, rows = Math.ceil(n / cols);
  const cw = (area.w - (cols - 1) * gap) / cols, ch = (area.h - (rows - 1) * gap) / rows;
  // Une case trop large couperait les visages : on la resserre et on centre l'ensemble.
  const w = covers ? Math.min(cw, (ch * 2) / 3) : Math.min(cw, ch * 1.05);
  const h = covers ? (w * 3) / 2 : Math.min(ch, w * 1.55);
  const totalH = rows * h + (rows - 1) * gap;
  list.forEach((m, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
    const rowW = inRow * w + (inRow - 1) * gap;
    const shift = c.style === "duo" && cols === 2 && rows === 1 ? (i ? 1 : -1) * 14 * u : 0;
    const b: Box = { x: area.x + (area.w - rowW) / 2 + (i % cols) * (w + gap), y: area.y + (area.h - totalH) * (sit ? 1 : 0.5) + row * (h + gap) + shift, w, h: h - Math.abs(shift) };
    frame(c, b, tone, first);
    c.ops.push({ t: "img", src: m.src, fit: m.kind === "cover" ? "contain" : "cover", fx: m.fx, fy: m.fy, zoom: m.zoom, media: true, ...b });
  });
}

/* ---------- Fonds ---------- */

function background(c: Ctx, focus: Box) {
  const { W, H, u, theme } = c;
  rect(c, 0, 0, W, H, theme.bg);
  const cx = focus.x + focus.w / 2, cy = focus.y + focus.h / 2, R = Math.hypot(W, H);
  if (c.style === "prestige") {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2, d = 0.028;
      poly(c, [[cx, cy], [cx + R * Math.cos(a - d), cy + R * Math.sin(a - d)], [cx + R * Math.cos(a + d), cy + R * Math.sin(a + d)]], theme.accent, 0.07);
    }
    c.ops.push({ t: "grad", x: 0, y: H * 0.5, w: W, h: H * 0.5, dir: "v", stops: [[0, theme.bg, 0], [0.75, theme.bg, 0.96], [1, theme.bg, 1]] });
    rect(c, 22 * u, 22 * u, W - 44 * u, H - 44 * u, "none", { stroke: theme.accent, sw: 2 * u });
    rect(c, 32 * u, 32 * u, W - 64 * u, H - 64 * u, "none", { stroke: theme.accent2, sw: u });
  } else if (c.style === "manga") {
    poly(c, [[W * 0.58, 0], [W, 0], [W, H * 0.72], [W * 0.18, H], [0, H], [0, H * 0.9]], theme.accent);
    c.ops.push({ t: "dots", x: 0, y: 0, w: W * 0.5, h: H * 0.34, step: 16 * u, r: 2.4 * u, fill: theme.accent2, opacity: 0.16 });
    c.ops.push({ t: "dots", x: W * 0.55, y: H * 0.7, w: W * 0.45, h: H * 0.3, step: 16 * u, r: 2.4 * u, fill: theme.accent2, opacity: 0.22 });
    for (let i = 0; i < 9; i++) poly(c, [[W, H * 0.04 + i * 38 * u], [W * (0.72 + (i % 3) * 0.06), H * 0.06 + i * 38 * u], [W, H * 0.048 + i * 38 * u]], theme.accent2, 0.75);
  } else if (c.style === "cinematic") {
    c.ops.push({ t: "grad", x: 0, y: 0, w: W, h: H, dir: "v", stops: [[0, "#1d3355", 1], [0.55, "#0b1426", 1], [1, "#04070d", 1]] });
    poly(c, [[W * 0.62, 0], [W * 0.78, 0], [W * 0.2, H], [W * 0.1, H]], theme.accent, 0.07);
    poly(c, [[W * 0.84, 0], [W * 0.88, 0], [W * 0.34, H], [W * 0.32, H]], theme.accent2, 0.09);
    for (let i = 0; i < 70; i++) {
      // Grain lumineux déterministe (même rendu à l'aperçu et à l'export).
      const x = ((i * 619) % 997) / 997 * W, y = ((i * 383) % 991) / 991 * H * 0.6;
      rect(c, x, y, 2 * u, 2 * u, theme.paper, { opacity: 0.25 });
    }
  } else {
    poly(c, [[0, 0], [W * 0.68, 0], [W * 0.32, H], [0, H]], "#4a1530");
    poly(c, [[W * 0.68, 0], [W * 0.695, 0], [W * 0.335, H], [W * 0.32, H]], theme.accent, 0.32);
    for (let i = 1; i <= 7; i++) c.ops.push({ t: "ring", cx, cy, r: i * 112 * u, stroke: theme.accent2, sw: 1.5 * u, opacity: 0.16 });
  }
}

/* ---------- En-tête et pied ---------- */

function header(c: Ctx, x: number, y: number, w: number, centered: boolean): number {
  const { u, theme, model } = c;
  const ink = c.style === "manga" ? theme.accent2 : theme.accent;
  const catInk = c.style === "manga" ? theme.accent2 : theme.nameInk;
  const seal = (c.wide ? 104 : c.tall ? 132 : 96) * u;
  let cy = y;
  if (centered) {
    sealAt(c, x + (w - seal) / 2, cy, seal); cy += seal + 6 * u;
    cy += label(c, `GUILDE OTAKU AWARDS ${model.year}`, x, cy, w, 27 * u, ink, { spacing: 6 * u, align: "center" }) + 8 * u;
  } else {
    sealAt(c, x, cy, seal);
    const tx = x + seal + 20 * u, tw = w - seal - 20 * u;
    label(c, "GUILDE OTAKU", tx, cy + seal * 0.14, tw, 28 * u, ink, { spacing: 7 * u });
    label(c, `AWARDS ${model.year}`, tx, cy + seal * 0.46, tw, 40 * u, catInk, { font: "display" });
    cy += seal + 20 * u;
  }
  const f = fitText(c, model.category.toUpperCase(), "display", w, (c.tall ? 60 : c.wide ? 50 : 46) * u, 2);
  block(c, f, x, cy, w, "display", catInk, centered ? "center" : "left");
  cy += f.h + 10 * u;
  rect(c, centered ? x + w / 2 - 90 * u : x, cy, 180 * u, 5 * u, c.style === "manga" ? theme.accent2 : theme.accent);
  return cy + 5 * u - y;
}

function footer(c: Ctx) {
  const { W, H, u, M, theme, model } = c;
  const y = H - M - 24 * u;
  const manga = c.style === "manga";
  if (model.status) {
    rect(c, M, y - 8 * u, W - 2 * M, 40 * u, manga ? theme.accent2 : theme.accent);
    label(c, STATUS_TEXT[model.status], M + 12 * u, y - u, W - 2 * M - 24 * u, 23 * u, manga ? theme.paper : "#14100a", { font: "black", align: "center", spacing: 3 * u });
    return 40 * u + 8 * u;
  }
  if (manga) rect(c, M, y - 8 * u, W - 2 * M, 40 * u, theme.accent2);
  else rect(c, M, y - 10 * u, W - 2 * M, 1.5 * u, theme.accent, { opacity: 0.6 });
  const ink = manga ? theme.paper : theme.dim, side = manga ? 14 * u : 0;
  label(c, "GUILDE OTAKU", M + side, y, (W - 2 * M) / 2 - side, 22 * u, ink, { spacing: 6 * u });
  label(c, `CÉRÉMONIE ${model.year}`, W / 2, y, (W - 2 * M) / 2 - side, 22 * u, ink, { spacing: 6 * u, align: "right" });
  return 40 * u + 8 * u;
}

/** En-tête resserré sur une ligne : le podium garde la hauteur pour les visuels. */
function compactHeader(c: Ctx, x: number, y: number, w: number): number {
  const { u, theme, model } = c;
  const manga = c.style === "manga";
  const seal = 118 * u;
  sealAt(c, x, y, seal);
  const tx = x + seal + 22 * u, tw = w - seal - 22 * u;
  label(c, `GUILDE OTAKU AWARDS ${model.year}`, tx, y + 4 * u, tw, 26 * u, manga ? theme.accent2 : theme.accent, { spacing: 5 * u });
  const f = fitText(c, model.category.toUpperCase(), "display", tw, 48 * u, 2, seal - 36 * u);
  block(c, f, tx, y + 40 * u, tw, "display", manga ? theme.accent2 : theme.nameInk);
  return Math.max(seal, 40 * u + f.h);
}

/* ---------- Composition Vainqueur ---------- */

const names = (p: Place) => p.entries.map((e) => e.name);

function nameBlock(c: Ctx, place: Place, x: number, w: number, maxH: number, centered: boolean) {
  const { u, theme, model } = c;
  const align = centered ? "center" as const : "left" as const;
  const subs = [...new Set(place.entries.map((e) => e.sub).filter(Boolean))].join(" / ");
  const stats = place.entries.length === 1 ? place.entries[0].stats : place.entries.map((e) => e.stats).filter(Boolean).join("  /  ");
  const kh = 46 * u, extra = (subs ? 44 * u : 0) + (stats ? 40 * u : 0);
  const value = names(place).join(" & ").toUpperCase();
  const big = (c.wide ? 150 : c.tall ? 176 : 138) * u;
  const f = fitText(c, value, "black", w - (c.style === "manga" ? 48 * u : 0), big, value.length > 60 ? (c.wide ? 5 : 4) : value.length > 34 ? 3 : 2, maxH - kh - extra - 24 * u);
  const total = kh + 12 * u + f.h + extra + (c.style === "manga" ? 24 * u : 0);
  return {
    h: total,
    draw(y: number) {
      let cy = y;
      const kicker = model.kicker.toUpperCase();
      const kw = Math.min(w, c.measure(kicker, "black", 30 * u, 7 * u) + 40 * u);
      const kx = centered ? x + (w - kw) / 2 : x;
      if (c.style === "manga") rect(c, kx, cy, kw, 44 * u, theme.accent);
      else if (c.style === "duo") rect(c, kx, cy, kw, 44 * u, theme.plate);
      else if (centered) {
        const side = (w - kw) / 2 - 20 * u;
        if (side > 20 * u) { rect(c, x, cy + 21 * u, side, 1.5 * u, theme.accent); rect(c, x + w - side, cy + 21 * u, side, 1.5 * u, theme.accent); }
      } else rect(c, x, cy + 42 * u, kw, 2 * u, theme.accent);
      label(c, kicker, kx, cy + 7 * u, kw, 30 * u, c.style === "manga" || c.style === "duo" ? "#fff6e4" : theme.accent, { font: "black", spacing: 7 * u, align: c.style === "manga" || c.style === "duo" || centered ? "center" : "left" });
      cy += kh + 12 * u;
      if (c.style === "manga") {
        // Cartouche encré, légèrement oblique, derrière le nom.
        poly(c, [[x - 10 * u, cy + 4 * u], [x + w + 10 * u, cy - 6 * u], [x + w, cy + f.h + 22 * u], [x, cy + f.h + 30 * u]], theme.accent2);
        cy += 12 * u;
        block(c, f, x + 24 * u, cy, w - 48 * u, "black", theme.nameInk, align);
        cy += f.h + 12 * u;
      } else { block(c, f, x, cy, w, "black", theme.nameInk, align); cy += f.h; }
      if (subs) { label(c, subs, x, cy + 14 * u, w, 30 * u, c.style === "manga" ? theme.accent2 : theme.dim, { font: "body", align }); cy += 44 * u; }
      if (stats) label(c, stats, x, cy + 12 * u, w, 28 * u, c.style === "manga" ? theme.accent2 : theme.accent, { font: "bold", spacing: 2 * u, align });
    },
  };
}

function winner(c: Ctx, place: Place) {
  const { W, H, u, M, wide } = c;
  const media = place.entries.flatMap((e) => e.media);
  const inner = W - 2 * M;
  const tone = c.style === "cinematic" ? c.theme.accent2 : c.style === "duo" ? c.theme.accent2 : c.theme.accent;
  const foot = 56 * u;

  if (wide) {
    const artLeft = c.style === "duo" || c.style === "cinematic";
    const colW = inner * 0.47, artW = inner - colW - 56 * u;
    const art: Box = { x: artLeft ? M + 14 * u : W - M - artW - 14 * u, y: M + 14 * u, w: artW, h: H - 2 * M - foot - 28 * u };
    const colX = artLeft ? W - M - colW : M;
    const centered = c.style === "prestige" || c.style === "duo";
    background(c, art);
    gallery(c, media, art, tone, true);
    const hh = header(c, colX, M + 10 * u, colW, centered);
    const room = H - M - foot - (M + 10 * u + hh) - 30 * u;
    const nb = nameBlock(c, place, colX, colW, room, centered);
    nb.draw(H - M - foot - 16 * u - nb.h);
    footer(c);
    return;
  }

  const centered = c.style === "prestige" || c.style === "duo" || (c.style === "cinematic" && media.some((m) => m.kind === "cover"));
  const bleed = c.style === "cinematic" && media.length === 1 && media[0].kind === "portrait" && c.tall;
  // Les hauteurs se calculent d'abord, le dessin vient après le fond.
  const probe: Ctx = { ...c, ops: [] };
  const headH = header(probe, M, M, inner, centered);
  const nameMax = H * (media.some((m) => m.kind === "cover") && H / W < 1.5 ? 0.22 : 0.3);
  const nb0 = nameBlock(probe, place, M, inner, nameMax, centered);
  const nameY = H - M - foot - 18 * u - nb0.h;

  if (bleed) {
    const art: Box = { x: 0, y: M + headH + 20 * u, w: W, h: nameY + 40 * u - (M + headH + 20 * u) };
    background(c, art);
    c.ops.push({ t: "img", src: media[0].src, fit: "cover", fx: media[0].fx, fy: media[0].fy, zoom: media[0].zoom, media: true, ...art });
    rect(c, 0, art.y - 4 * u, W, 4 * u, c.theme.accent2);
    c.ops.push({ t: "grad", x: 0, y: art.y + art.h - 120 * u, w: W, h: 122 * u, dir: "v", stops: [[0, c.theme.bg, 0], [1, c.theme.bg, 1]] });
    rect(c, 0, art.y + art.h, W, H - art.y - art.h, c.theme.bg);
    rect(c, 24 * u, 24 * u, W - 48 * u, H - 48 * u, "none", { stroke: c.theme.accent2, sw: 1.5 * u });
    header(c, M, M, inner, true);
  } else {
    const art: Box = { x: M + 14 * u, y: M + headH + 38 * u, w: inner - 28 * u, h: nameY - (M + headH + 38 * u) - 38 * u };
    if (c.style === "prestige") { art.x += inner * 0.07; art.w -= inner * 0.14; }
    if (c.style === "manga") { art.x = M + inner * 0.06; art.w = inner * 0.92; }
    background(c, art);
    header(c, M, M, inner, centered);
    gallery(c, media, art, tone, true);
    if (c.style === "duo") {
      const s = 30 * u, cy = art.y + art.h + 20 * u;
      poly(c, [[W / 2, cy - s], [W / 2 + s, cy], [W / 2, cy + s], [W / 2 - s, cy]], c.theme.accent);
    }
  }
  nameBlock(c, place, M, inner, nameMax, centered).draw(nameY);
  footer(c);
}

/* ---------- Composition Podium ---------- */

function slot(c: Ctx, place: Place, b: Box) {
  const { u, theme } = c;
  const first = place.place === 1, metal = METAL[place.place - 1];
  const list = place.entries;
  const nameSize = (first ? (c.tall ? 92 : 70) : (c.tall ? 60 : 46)) * u;
  const barH = (first ? 48 : 40) * u;
  const capW = b.w - 24 * u;
  const maxEach = (b.h * (list.length > 1 ? 0.4 : 0.26)) / list.length;
  const rows = list.map((e) => {
    const statH = e.stats ? Math.min(28 * u, maxEach * 0.3) : 0;
    const f = fitText(c, e.name.toUpperCase(), "black", capW, nameSize, list.length > 2 ? 1 : e.name.length > 60 ? 5 : e.name.length > 30 ? 3 : 2, maxEach - statH);
    return { e, f, statH, h: f.h + statH + 10 * u };
  });
  const capH = rows.reduce((a, r) => a + r.h, 0) + 14 * u;
  const art: Box = { x: b.x + 14 * u, y: b.y + 14 * u, w: b.w - 28 * u, h: b.h - capH - barH - 34 * u };
  gallery(c, list.flatMap((e) => e.media.slice(0, list.length > 1 ? 1 : 4)), art, metal, first, true);

  // Marche du podium : métal, rang, puis noms.
  const y = art.y + art.h + 20 * u;
  if (c.style === "manga") poly(c, [[b.x - 4 * u, y + 6 * u], [b.x + b.w + 4 * u, y - 4 * u], [b.x + b.w, y + barH], [b.x, y + barH]], metal);
  else if (c.style === "duo") rect(c, b.x + b.w * 0.08, y, b.w * 0.84, barH, metal);
  else if (c.style === "cinematic") { rect(c, b.x, y, b.w, 3 * u, metal); rect(c, b.x, y + barH - 2 * u, b.w, u, metal, { opacity: 0.5 }); }
  else rect(c, b.x, y, b.w, barH, metal);
  const rank = `${place.place === 1 ? "1RE" : `${place.place}E`} PLACE  ·  ${METAL_NAME[place.place - 1]}${list.length > 1 ? "  ·  EX AEQUO" : ""}`;
  // Le texte tient dans le bandeau, plus étroit que la marche en Duo.
  const inset = c.style === "duo" ? b.w * 0.08 + 8 * u : 10 * u;
  label(c, rank, b.x + inset, y + barH / 2 - (first ? 16 : 13) * u, b.w - 2 * inset, (first ? 31 : 25) * u, c.style === "cinematic" ? metal : "#15110a", { font: "black", align: "center", spacing: 3 * u });

  let top = y + barH + 6 * u;
  rect(c, b.x, top, b.w, capH, c.style === "manga" ? theme.accent2 : theme.bg, { opacity: c.style === "manga" ? 1 : 0.8 });
  top += 10 * u;
  for (const r of rows) {
    block(c, r.f, b.x + 12 * u, top, capW, "black", theme.nameInk, "center");
    if (r.statH) label(c, r.e.stats!, b.x + 12 * u, top + r.f.h + 2 * u, capW, r.statH * 0.85, c.style === "manga" ? "#f3c768" : theme.accent, { align: "center", spacing: 1.5 * u });
    top += r.h;
  }
}

function podium(c: Ctx) {
  const { W, H, u, M, wide, tall, model } = c;
  const inner = W - 2 * M, foot = 56 * u;
  const gap = 30 * u;
  const first = model.places.find((p) => p.place === 1) ?? model.places[0];
  const others = model.places.filter((p) => p !== first);
  // Marches 2, 1, 3 : le premier au centre, plus large et plus haut.
  const steps = (area: Box) => {
    // La 2e place à gauche, la 3e à droite, même quand l'une des deux n'est pas attribuée.
    const order = [others.find((p) => p.place === 2), first, others.find((p) => p.place === 3)].filter((p): p is Place => !!p);
    const weights = order.map((p) => (p === first ? 1.34 : 1));
    const total = weights.reduce((a, v) => a + v, 0), usable = area.w - gap * (order.length - 1);
    let x = area.x;
    order.forEach((p, i) => {
      const w = (usable * weights[i]) / total;
      const drop = p === first ? 0 : p.place === 2 ? area.h * 0.12 : area.h * 0.18;
      slot(c, p, { x, y: area.y + drop, w, h: area.h - drop });
      x += w + gap;
    });
  };

  if (wide) {
    // Paysage : en-tête en colonne à gauche, marches à droite.
    const colW = inner * 0.24;
    const area: Box = { x: M + colW + gap, y: M, w: inner - colW - gap, h: H - 2 * M - foot - 12 * u };
    background(c, area);
    const hh = header(c, M, M + 12 * u, colW, false);
    label(c, "LE PODIUM", M, M + hh + 60 * u, colW, 44 * u, c.style === "manga" ? c.theme.accent2 : c.theme.accent, { font: "black", spacing: 8 * u });
    steps(area);
    footer(c);
    return;
  }

  const probe: Ctx = { ...c, ops: [] };
  const headH = tall ? header(probe, M, M, inner, true) : compactHeader(probe, M, M, inner);
  const top = M + headH + 34 * u;
  const area: Box = { x: M, y: top, w: inner, h: H - M - foot - 14 * u - top };
  background(c, { x: area.x, y: area.y, w: area.w, h: area.h * 0.55 });
  if (tall) header(c, M, M, inner, true); else compactHeader(c, M, M, inner);

  if (H / W < 1.3) steps(area);
  else {
    // Vertical : le premier en haut, plus grand ; 2e et 3e côte à côte dessous.
    const heroH = area.h * (tall ? 0.55 : 0.58);
    const heroW = area.w * (tall ? 1 : 0.82);
    slot(c, first, { x: area.x + (area.w - heroW) / 2, y: area.y, w: heroW, h: heroH });
    const lowY = area.y + heroH + gap * 0.8, lowH = area.y + area.h - lowY;
    const lowW = (area.w - gap) / 2;
    others.forEach((p, i) => {
      const x = others.length === 1 ? area.x + (area.w - lowW) / 2 : area.x + i * (lowW + gap);
      slot(c, p, { x, y: lowY, w: lowW, h: lowH });
    });
  }
  footer(c);
}

export function layoutPoster(model: PosterModel, W: number, H: number, measure: Measure): Op[] {
  const u = Math.min(W, H) / 1080;
  const c: Ctx = {
    ops: [], W, H, u, M: 60 * u, theme: THEMES[model.style], style: model.style, measure,
    wide: W / H > 1.2, tall: H / W > 1.5, model,
  };
  if (!model.places.length) throw new Error("Aucun classement à afficher.");
  if (model.composition === "podium") podium(c);
  else winner(c, model.places[0]);
  return c.ops;
}

export const formatSize = (f: keyof typeof FORMATS) => FORMATS[f];

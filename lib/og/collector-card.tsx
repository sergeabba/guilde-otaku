// Cartes de collection pilotées par le personnage : la composition, les polices, les ornements et
// les couleurs viennent du portrait anime, du thème personnel du membre et des réglages de
// l'administrateur (lib/card/design.ts). Le grade ne donne que le sceau (nom, emblème, matière).
//
// Rendu natif : la composition est pensée en 1080 de large (2:3 = 1080 × 1620, 4:5 = 1080 × 1350)
// et agrandie en vectoriel avant rastérisation (ogResponse). Les portraits sont lus à la
// résolution utile ; s'ils sont trop petits pour la taille demandée, on le signale.
import sharp from "sharp";
import type { Member } from "../../data/members";
import { POUVOIRS } from "../../data/pouvoirs";
import { rankAccents, rankLogos, type Rank } from "../../app/config/ranks";
import { memberAwards, objectPosition } from "../member-extras";
import { mix, resolveTheme } from "../member-theme";
import { portraitAutoPalette } from "../portrait-palette-server";
import {
  EDITION_LABEL, FAMILY_LABEL, editionAvailability, resolveCardDesign,
  type CardDesign, type CardEdition, type CardFont, type ResolvedCardDesign,
} from "../card/design";
import { cardFontData, fontCss, pickFont, type FontChoice } from "./card-fonts";
import { EDITIONS, INK, PAPER, GOLD, awardText, cut, cutWords, hexA, metalGradient, onAccent, portraitData, safeHex, ogResponse } from "./member-art";

export type CardRatio = "23" | "45";
export const RATIO_SIZE: Record<CardRatio, { width: number; height: number }> = { "23": { width: 1080, height: 1620 }, "45": { width: 1080, height: 1350 } };

export class EditionUnavailable extends Error {}

export interface CardRenderInfo {
  family: string;
  familySource: string;
  edition: CardEdition;
  fontFallbacks: { role: "nom" | "titres"; from: CardFont; to: CardFont }[];
  lowRes: { face: "anime" | "réel"; width: number; needed: number }[];
  /** Couleurs effectivement utilisées (pour figer la carte depuis l'administration). */
  primary: string;
  secondary: string;
}

/* ------------------------------------------------------------------ SVG décoratifs (originaux) */

export const svg = (w: number, h: number, body: string) =>
  `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`).toString("base64")}`;

function rng(seed: number) {
  let s = seed || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export function ornamentSvg(kind: string, w: number, h: number, c: string, c2: string, alpha: number, seed: number, cx: number, cy: number): string | null {
  const r = rng(seed);
  const a = alpha.toFixed(2);
  switch (kind) {
    case "cercle": {
      const R = Math.min(w, h) * 0.42;
      const pts = Array.from({ length: 24 }, (_, i) => {
        const ang = (Math.PI * 2 * i) / 24 - Math.PI / 2, rr = i % 2 ? R * 0.62 : R * 0.9;
        return `${(cx + Math.cos(ang) * rr).toFixed(1)},${(cy + Math.sin(ang) * rr).toFixed(1)}`;
      }).join(" ");
      const ticks = Array.from({ length: 60 }, (_, i) => {
        const ang = (Math.PI * 2 * i) / 60, r1 = R * 1.02, r2 = R * (i % 5 ? 1.06 : 1.12);
        return `<line x1="${cx + Math.cos(ang) * r1}" y1="${cy + Math.sin(ang) * r1}" x2="${cx + Math.cos(ang) * r2}" y2="${cy + Math.sin(ang) * r2}"/>`;
      }).join("");
      return svg(w, h, `<g fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="3"><circle cx="${cx}" cy="${cy}" r="${R}"/><circle cx="${cx}" cy="${cy}" r="${R * 0.94}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${R * 0.55}"/><polygon points="${pts}" stroke-width="2"/>${ticks}</g>`);
    }
    case "etoiles": {
      const stars = Array.from({ length: 26 }, () => {
        const x = r() * w, y = r() * h, s = 6 + r() * 18;
        return `<path d="M${x} ${y - s}L${x + s * 0.22} ${y - s * 0.22}L${x + s} ${y}L${x + s * 0.22} ${y + s * 0.22}L${x} ${y + s}L${x - s * 0.22} ${y + s * 0.22}L${x - s} ${y}L${x - s * 0.22} ${y - s * 0.22}Z"/>`;
      }).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${stars}</g>`);
    }
    case "vagues": {
      const rows = [0.7, 0.78, 0.86, 0.94].map((k, i) => {
        const y = h * k, amp = 18 + i * 4, len = 180 - i * 18;
        let d = `M0 ${y}`;
        for (let x = 0; x <= w + len; x += len) d += ` Q${x + len / 4} ${y - amp} ${x + len / 2} ${y} T${x + len} ${y}`;
        return `<path d="${d}" fill="none" stroke="${i % 2 ? c2 : c}" stroke-width="${6 - i}" stroke-opacity="${a}"/>`;
      }).join("");
      return svg(w, h, rows);
    }
    case "feuilles": {
      const leaf = (x: number, y: number, s: number, rot: number) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0C${s * 0.5} ${-s * 0.35} ${s} ${-s * 0.1} ${s * 1.4} 0C${s} ${s * 0.1} ${s * 0.5} ${s * 0.35} 0 0Z"/><path d="M0 0L${s * 1.3} 0" stroke="${c2}" stroke-width="2" fill="none"/></g>`;
      const list = [[60, 80, 90, 20], [20, 160, 70, 60], [w - 70, 90, 90, 160], [w - 30, 180, 70, 120], [60, h - 90, 90, -30], [w - 60, h - 110, 90, 200], [120, h - 40, 60, -60], [w - 140, h - 40, 60, 230]]
        .map(([x, y, s, rot]) => leaf(x, y, s, rot)).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${list}</g>`);
    }
    case "eclairs": {
      const bolt = (x: number, y: number, s: number) => `<path d="M${x} ${y}L${x - s * 0.3} ${y + s * 0.55}L${x + s * 0.05} ${y + s * 0.5}L${x - s * 0.25} ${y + s}L${x + s * 0.35} ${y + s * 0.38}L${x} ${y + s * 0.42}L${x + s * 0.25} ${y}Z"/>`;
      const list = Array.from({ length: 7 }, () => bolt(r() * w, r() * h * 0.9, 70 + r() * 120)).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}" stroke="${INK}" stroke-opacity="${a}" stroke-width="3">${list}</g>`);
    }
    case "engrenages": {
      const gear = (x: number, y: number, R: number) => {
        const teeth = 14, pts: string[] = [];
        for (let i = 0; i < teeth * 2; i++) {
          const ang = (Math.PI * i) / teeth, rr = i % 2 ? R * 0.84 : R;
          pts.push(`${(x + Math.cos(ang) * rr).toFixed(1)},${(y + Math.sin(ang) * rr).toFixed(1)}`);
        }
        return `<polygon points="${pts.join(" ")}"/><circle cx="${x}" cy="${y}" r="${R * 0.45}"/><circle cx="${x}" cy="${y}" r="${R * 0.18}"/>`;
      };
      return svg(w, h, `<g fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="4">${gear(w * 0.1, h * 0.12, 110)}${gear(w * 0.92, h * 0.2, 80)}${gear(w * 0.88, h * 0.88, 130)}${gear(w * 0.06, h * 0.82, 70)}</g>`);
    }
    case "nuages": {
      const swirl = (x: number, y: number, s: number) => `<path d="M${x} ${y}c${s * 0.2} ${-s * 0.4} ${s * 0.7} ${-s * 0.4} ${s * 0.8} 0c${s * 0.05} ${s * 0.25} ${-s * 0.25} ${s * 0.35} ${-s * 0.35} ${s * 0.12}M${x + s * 0.8} 0" /><path d="M${x - s * 0.6} ${y + s * 0.18}H${x + s * 1.6}"/>`;
      const list = [[90, 120, 130], [w - 260, 90, 160], [140, h - 160, 150], [w - 220, h - 130, 120]].map(([x, y, s]) => swirl(x, y, s)).join("");
      return svg(w, h, `<g fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="7" stroke-linecap="round">${list}</g>`);
    }
    case "flammes": {
      const list = Array.from({ length: 9 }, (_, i) => {
        const x = (w / 8) * i, s = 120 + r() * 140;
        return `<path d="M${x - s * 0.3} ${h}C${x - s * 0.35} ${h - s * 0.5} ${x + s * 0.1} ${h - s * 0.6} ${x} ${h - s}C${x + s * 0.3} ${h - s * 0.6} ${x + s * 0.4} ${h - s * 0.3} ${x + s * 0.3} ${h}Z"/>`;
      }).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${list}</g>`);
    }
  }
  return null;
}

export function effectSvg(kind: string, w: number, h: number, c: string, alpha: number, cx: number, cy: number, seed: number): string | null {
  const a = alpha.toFixed(2), r = rng(seed);
  switch (kind) {
    case "rayons": {
      const n = 28, R = Math.hypot(w, h);
      const wedges = Array.from({ length: n }, (_, i) => {
        if (i % 2) return "";
        const a1 = (Math.PI * 2 * i) / n, a2 = (Math.PI * 2 * (i + 1)) / n;
        return `<polygon points="${cx},${cy} ${cx + Math.cos(a1) * R},${cy + Math.sin(a1) * R} ${cx + Math.cos(a2) * R},${cy + Math.sin(a2) * R}"/>`;
      }).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${wedges}</g>`);
    }
    case "vitesse": {
      const lines = Array.from({ length: 46 }, () => {
        const y = r() * h, len = 120 + r() * 420, x = r() * w, t = 1 + r() * 4;
        return `<rect x="${x}" y="${y}" width="${len}" height="${t}" transform="rotate(-14 ${x} ${y})"/>`;
      }).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${lines}</g>`);
    }
    case "eclats": {
      const list = Array.from({ length: 22 }, () => {
        const x = r() * w, y = r() * h, s = 10 + r() * 34, rot = r() * 180;
        return `<polygon points="0,${-s} ${s * 0.25},0 0,${s * 0.6} ${-s * 0.25},0" transform="translate(${x} ${y}) rotate(${rot})"/>`;
      }).join("");
      return svg(w, h, `<g fill="${c}" fill-opacity="${a}">${list}</g>`);
    }
    case "grille": {
      const v = Array.from({ length: 19 }, (_, i) => `<line x1="${cx}" y1="${h * 0.55}" x2="${(w / 18) * i * 3 - w}" y2="${h}"/>`).join("");
      const hl = Array.from({ length: 9 }, (_, i) => { const y = h * 0.55 + (h * 0.45) * Math.pow(i / 8, 1.8); return `<line x1="0" y1="${y}" x2="${w}" y2="${y}"/>`; }).join("");
      return svg(w, h, `<g stroke="${c}" stroke-opacity="${a}" stroke-width="2">${v}${hl}</g>`);
    }
  }
  return null;
}

export function textureStyle(kind: string, ink: string, intensity: number): React.CSSProperties | null {
  const k = 0.5 + intensity / 4;
  switch (kind) {
    case "trame": return { backgroundImage: `radial-gradient(circle, ${hexA(ink, 0.22 * k)} 2.4px, transparent 3px)`, backgroundSize: "16px 16px" };
    case "lignes": return { backgroundImage: `repeating-linear-gradient(0deg, rgba(255,255,255,${0.05 * k}) 0px, rgba(255,255,255,${0.05 * k}) 2px, transparent 2px, transparent 6px)` };
    case "holo": return { backgroundImage: `linear-gradient(120deg, rgba(255,80,170,${0.16 * k}) 0%, rgba(255,230,90,${0.12 * k}) 22%, rgba(90,255,200,${0.14 * k}) 44%, rgba(90,140,255,${0.16 * k}) 66%, rgba(220,110,255,${0.14 * k}) 88%)` };
  }
  return null;
}

const tiles = new Map<string, Promise<string>>();
/** Tuile de grain 256 px (bruit précalculé, répété) : bien plus rapide qu'un filtre de turbulence en 2K. */
function grainTile(paper: boolean): Promise<string> {
  const key = paper ? "p" : "g";
  let t = tiles.get(key);
  if (!t) {
    const N = 256, raw = Buffer.alloc(N * N * 4), r = rng(paper ? 7 : 11);
    for (let i = 0; i < N * N; i++) {
      const v = r();
      // Papier : fibres brunes douces ; grain : points clairs et sombres.
      const light = paper ? false : v > 0.5;
      raw[i * 4] = paper ? 115 : light ? 255 : 0;
      raw[i * 4 + 1] = paper ? 96 : light ? 255 : 0;
      raw[i * 4 + 2] = paper ? 70 : light ? 255 : 0;
      raw[i * 4 + 3] = Math.round((paper ? (r() * 0.6 + v * 0.4) : Math.abs(v - 0.5) * 2) * 255 * (paper ? 0.5 : 0.55));
    }
    t = sharp(raw, { raw: { width: N, height: N, channels: 4 } }).blur(paper ? 0.8 : 0.3).png().toBuffer().then((b) => `data:image/png;base64,${b.toString("base64")}`);
    tiles.set(key, t);
  }
  return t;
}

export async function grainSvg(w: number, h: number, intensity: number, paper: boolean): Promise<string> {
  const op = (paper ? 0.3 : 0.2) * (0.6 + intensity / 3);
  const tile = await grainTile(paper);
  return svg(w, h, `<defs><pattern id="g" width="256" height="256" patternUnits="userSpaceOnUse"><image href="${tile}" width="256" height="256"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)" opacity="${op.toFixed(2)}"/>`);
}

export function laurelSvg(w: number, h: number, c: string): string {
  const branch = (side: 1 | -1) => {
    const cx = w / 2, leaves: string[] = [];
    for (let i = 0; i < 11; i++) {
      const t = i / 10, ang = Math.PI * (0.55 + 0.75 * t);
      const x = cx + side * Math.cos(ang) * -w * 0.46, y = h * 0.52 - Math.sin(ang) * h * 0.46 + h * 0.08;
      leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="13" ry="30" transform="rotate(${(side * (40 + t * 70)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
    }
    return leaves.join("");
  };
  return svg(w, h, `<g fill="${c}">${branch(1)}${branch(-1)}</g>`);
}

function buntingSvg(w: number, colors: string[]): string {
  const n = 13, step = w / n;
  const flags = Array.from({ length: n }, (_, i) => `<polygon points="${i * step + 6},18 ${(i + 1) * step - 6},18 ${(i + 0.5) * step},${74 + (i % 2) * 10}" fill="${colors[i % colors.length]}" stroke="${INK}" stroke-width="3"/>`).join("");
  return svg(w, 100, `<path d="M0 14Q${w / 2} 34 ${w} 14" stroke="${INK}" stroke-width="4" fill="none"/>${flags}`);
}

function cornerSvg(w: number, h: number, c: string): string {
  const corner = (tr: string) => `<g transform="${tr}"><path d="M10 90V10H90" fill="none" stroke="${c}" stroke-width="5"/><path d="M26 70V26H70" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="10" cy="10" r="9" fill="${c}"/><path d="M40 10q10 16 26 0M10 40q16 10 0 26" fill="none" stroke="${c}" stroke-width="2.5"/></g>`;
  return svg(w, h, `${corner("")}${corner(`translate(${w} 0) scale(-1 1)`)}${corner(`translate(0 ${h}) scale(1 -1)`)}${corner(`translate(${w} ${h}) scale(-1 -1)`)}`);
}

/* ------------------------------------------------------------------ Portraits */

export interface Pic { src: string; width: number; height: number }

export async function loadPic(src: string | undefined, origin: string, width: number, treat?: "manga" | "cinema"): Promise<Pic | null> {
  const data = await portraitData(src, origin, width);
  if (!data) return null;
  try {
    let buf: Buffer = Buffer.from(data.split(",")[1], "base64");
    const meta = await sharp(buf).metadata();
    if (treat === "manga") buf = await sharp(buf).grayscale().linear(1.35, -38).sharpen({ sigma: 0.8 }).jpeg({ quality: 90 }).toBuffer();
    if (treat === "cinema") buf = await sharp(buf).modulate({ saturation: 0.82, brightness: 0.96 }).linear(1.1, -10).jpeg({ quality: 90 }).toBuffer();
    return { src: treat ? `data:image/jpeg;base64,${buf.toString("base64")}` : data, width: meta.width ?? 0, height: meta.height ?? 0 };
  } catch { return null; }
}

/** Portrait recadré : cadrage (pourcentages) et zoom, sans jamais déformer. */
export function Photo({ pic, w, h, focus, zoom, radius, shape }: { pic: Pic | null; w: number; h: number; focus: string; zoom: number; radius?: number; shape?: number[][] }) {
  const [fx, fy] = focus.split(" ").map((v) => parseFloat(v) / 100);
  const iw = Math.round(w * zoom), ih = Math.round(h * zoom);
  const ox = Math.round((iw - w) * (isNaN(fx) ? 0.5 : fx)), oy = Math.round((ih - h) * (isNaN(fy) ? 0.2 : fy));
  // Satori ne découpe une image que si le clipPath est posé sur elle (celui d'un parent est ignoré).
  const clipPath = shape && `polygon(${shape.map(([x, y]) => `${Math.round(x + ox)}px ${Math.round(y + oy)}px`).join(", ")})`;
  return (
    <div style={{ position: "relative", display: "flex", width: w, height: h, ...(clipPath ? {} : { overflow: "hidden", background: "#1d1a22" }), ...(radius ? { borderTopLeftRadius: radius, borderTopRightRadius: radius } : {}) }}>
      {pic ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pic.src} width={iw} height={ih} alt="" style={{ position: "absolute", left: -ox, top: -oy, width: iw, height: ih, objectFit: "cover", objectPosition: focus, ...(clipPath ? { clipPath } : {}), ...(radius && zoom === 1 ? { borderTopLeftRadius: radius, borderTopRightRadius: radius } : {}) }} />
      ) : (
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", fontFamily: "Dela Gothic One", fontSize: Math.round(w / 4), color: "rgba(244,239,228,0.12)" }}>?</div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Typographie */

const WIDTH_FACTOR: Record<CardFont, number> = {
  dela: 0.98, bangers: 0.56, kaushan: 0.66, playfair: 0.64, cinzel: 0.86, medieval: 0.62, fraktur: 0.58, bebas: 0.44,
  orbitron: 0.9, audiowide: 0.8, anton: 0.5, caveat: 0.46, cormorant: 0.54, fell: 0.66, barlow: 0.52,
};
export const UPPER: Partial<Record<CardFont, boolean>> = { bebas: true, anton: true, orbitron: true, audiowide: true, dela: true, barlow: true, bangers: true };

export function fitName(name: string, font: CardFont, width: number, max: number, tracking: number, lines = 2): number {
  const words = name.split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length), 1);
  const f = WIDTH_FACTOR[font];
  const byWord = width / (longest * f + (longest * tracking) / 40);
  const byTotal = name.length > 14 ? (width * lines) / (name.length * f * 1.08) : max;
  return Math.round(Math.max(40, Math.min(max, byWord, byTotal)));
}

export function outlineShadow(color: string, px: number, drop: string | null): string {
  const o = [[px, 0], [-px, 0], [0, px], [0, -px], [px, px], [-px, -px], [px, -px], [-px, px]].map(([x, y]) => `${x}px ${y}px 0 ${color}`);
  return [...o, ...(drop ? [drop] : [])].join(", ");
}

/* ------------------------------------------------------------------ Rendu */

export interface CardRenderOptions {
  face?: "anime" | "real" | "both";
  edition?: CardEdition;
  ratio?: CardRatio;
  scale?: number;
  /** Réglages non enregistrés (aperçu de l'administration). */
  design?: CardDesign;
  /** Coins transparents (PNG détouré). */
  alpha?: boolean;
}

export async function renderCollectorCard(m: Member, origin: string, opts: CardRenderOptions = {}): Promise<{ image: Response; info: CardRenderInfo }> {
  const ratio = opts.ratio ?? "23";
  const { width: W, height: H } = RATIO_SIZE[ratio];
  const scale = opts.scale ?? 1;
  const design = opts.design ?? m.extras?.card;
  const awards = memberAwards(m);
  const edition: CardEdition = opts.edition ?? design?.edition ?? "original";
  if (edition === "gravure") throw new Error("La Gravure a son propre moteur (renderMemberCard).");
  const why = editionAvailability({ birthday: m.birthday, awardsCount: awards.length })[edition];
  if (why) throw new EditionUnavailable(why);

  const rankAccent = safeHex(rankAccents[m.rank as Rank] ?? m.color);
  const computed = await portraitAutoPalette(m.animeChar).catch(() => null);
  const theme = resolveTheme(m.extras?.theme, rankAccent, m.animeChar, computed);
  const d: ResolvedCardDesign = resolveCardDesign(design, {
    id: m.id, ambiance: theme.ambiance, portraitColor: computed?.primary ?? null, portrait: m.animeChar,
    primary: theme.primary, secondary: theme.secondary,
  }, edition);

  // Les éditions sont de vraies variations de composition, pas seulement de couleur.
  let composition = d.composition, texture = d.texture, frame = d.frame, nameFont = d.name, titleFont = d.title, effect = d.effect, ornament = d.ornament;
  let base = d.base;
  const adminTypo = design?.typo ?? {};
  if (edition === "manga") { composition = "diagonale"; texture = "trame"; frame = "trait"; base = "papier"; effect = "vitesse"; ornament = "aucun"; nameFont = adminTypo.name ?? (d.name === "dela" ? "dela" : "bangers"); titleFont = adminTypo.title ?? "barlow"; }
  if (edition === "cinematique") { composition = "cinema"; texture = "grain"; frame = "aucun"; nameFont = adminTypo.name ?? "bebas"; ornament = "aucun"; effect = "aucun"; }
  if (edition === "awards") { composition = "arche"; frame = "double"; ornament = "aucun"; }
  if (edition === "collector") { texture = "holo"; }
  // Ces éditions ont besoin du portrait en grand : le cinémascope les rendrait identiques.
  if ((edition === "signature" || edition === "collector" || edition === "anniversaire") && composition === "cinema") composition = edition === "collector" ? "cadre" : "affiche";
  const metal = (EDITIONS[m.rank] ?? { metal: ["#6b5a2a", "#f3e3b0", "#a68a3c"] as [string, string, string] }).metal;

  const primary = safeHex(d.primary), secondary = safeHex(d.secondary);
  const paperBase = base === "papier";
  const bg = d.bgColor ?? (paperBase ? "#f4efe4" : base === "nuit" ? mix(primary, "#05060f", 0.86) : mix(primary, INK, 0.9));
  const ink = paperBase ? INK : PAPER;
  const nameColor = d.typoColor ?? (composition === "editorial" || paperBase && composition !== "affiche" ? INK : PAPER);
  const it = d.intensity;

  // Portraits : anime en vedette (le personnage pilote la carte), réel en médaillon.
  const face = opts.face ?? "both";
  const mainIsAnime = !(face === "real" && m.photo) && !!m.animeChar;
  const want = Math.min(1920, Math.round(W * scale * d.zoom));
  const treat = edition === "manga" ? "manga" : edition === "cinematique" ? "cinema" : undefined;
  const [main, second, rankLogo] = await Promise.all([
    loadPic(mainIsAnime ? m.animeChar : m.photo, origin, want > 1080 ? 1920 : 1080, treat),
    face === "both" && m.animeChar && m.photo ? loadPic(m.photo, origin, 640, treat) : Promise.resolve(null),
    portraitData(rankLogos[m.rank as Rank], origin, 128),
  ]);
  const focusMain = d.focus ? `${d.focus.x}% ${d.focus.y}%` : objectPosition(mainIsAnime ? m.extras?.animeFocus : m.extras?.photoFocus, "50% 18%");
  const focusSecond = objectPosition(m.extras?.photoFocus, "50% 20%");

  // Textes réels uniquement.
  const pv = POUVOIRS[m.id] ?? null;
  const character = m.extras?.animeSeries?.character?.trim() || null;
  const universe = m.extras?.animeSeries?.title?.trim() || null;
  const stats = m.stats ? ([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as const).filter(([, v]) => typeof v === "number" && v > 0) : [];
  const special = m.special?.name && m.special.name !== "—" ? m.special.name : null;
  const quote = m.bio?.trim() ? cutWords(m.bio.trim(), composition === "editorial" ? 170 : 110) : null;
  const num = `N°${String(m.id).padStart(3, "0")}`;
  const show = d.show;

  const titleTexts = [character, universe, m.rank, pv?.bankai.nom, pv?.domaine.nom, special, EDITION_LABEL[edition], FAMILY_LABEL[d.family], num, "GUILDE OTAKU", ...awards.slice(0, 4).map(awardText)].filter(Boolean).join(" ");
  const [nameChoice, titleChoice, signChoice]: FontChoice[] = await Promise.all([
    pickFont(nameFont, m.name), pickFont(titleFont, titleTexts), pickFont("caveat", m.name),
  ]);
  const NF = nameChoice.font, TF = titleChoice.font;
  const fontFallbacks: CardRenderInfo["fontFallbacks"] = [];
  if (nameChoice.fallbackFrom) fontFallbacks.push({ role: "nom", from: nameChoice.fallbackFrom, to: NF });
  if (titleChoice.fallbackFrom) fontFallbacks.push({ role: "titres", from: titleChoice.fallbackFrom, to: TF });
  const fonts = await cardFontData([NF, TF, ...(edition === "signature" ? [signChoice.font] : [])]);

  const nameText = UPPER[NF] ? m.name.toUpperCase() : m.name;
  const T = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ display: "flex", ...fontCss(TF), fontSize: size, letterSpacing: TF === "barlow" || TF === "bebas" ? 3 : 1, ...(UPPER[TF] || TF === "cinzel" ? { textTransform: "uppercase" as const } : {}), ...extra });
  const nameStyle = (size: number): React.CSSProperties => ({
    display: "flex", flexWrap: "wrap", ...fontCss(NF), fontSize: size, lineHeight: NF === "caveat" || NF === "kaushan" ? 1.08 : 0.98,
    letterSpacing: d.tracking, color: nameColor, justifyContent: d.align === "center" ? "center" : d.align === "right" ? "flex-end" : "flex-start",
    textAlign: d.align,
    textShadow: d.outline ? outlineShadow(nameColor === INK ? PAPER : INK, Math.max(2, Math.round(size / 28)), d.shadow ? `${Math.round(size / 14)}px ${Math.round(size / 14)}px 0 ${primary}` : null)
      : d.shadow ? `${Math.max(3, Math.round(size / 18))}px ${Math.max(3, Math.round(size / 18))}px 0 ${nameColor === INK ? primary : hexA(INK, 0.9)}` : "none",
  });

  // Faible résolution : signalée, jamais masquée.
  const lowRes: CardRenderInfo["lowRes"] = [];
  const shownW = Math.round((composition === "arche" ? W - 240 : composition === "editorial" ? W * 0.56 : W) * scale * d.zoom);
  if (main && main.width && main.width < shownW * 0.7) lowRes.push({ face: mainIsAnime ? "anime" : "réel", width: main.width, needed: shownW });

  /* Couches communes */
  const layer = (style: React.CSSProperties) => <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", ...style }} />;
  const img = (src: string | null, style: React.CSSProperties = {}) => src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} width={W} height={H} alt="" style={{ position: "absolute", top: 0, left: 0, width: W, height: H, ...style }} />
    : null;
  const focal = composition === "arche" ? [W / 2, H * 0.38] : composition === "cinema" ? [W / 2, H * 0.45] : [W * 0.55, H * 0.32];
  const bgLayer = (() => {
    switch (d.background) {
      case "uni": return layer({ background: mix(bg, primary, 0.1) });
      case "rayonnant": return layer({ backgroundImage: `radial-gradient(circle at 50% 36%, ${hexA(primary, 0.55)} 0%, ${hexA(secondary, 0.22)} 38%, ${hexA(bg, 0)} 72%)` });
      case "partage": return layer({ backgroundImage: `linear-gradient(118deg, ${hexA(primary, 0.5)} 0%, ${hexA(primary, 0.5)} 46%, ${hexA(secondary, 0.32)} 46%, ${hexA(secondary, 0.12)} 100%)` });
      default: return layer({ backgroundImage: `linear-gradient(170deg, ${hexA(primary, 0.6)} 0%, ${hexA(secondary, 0.26)} 44%, ${hexA(bg, 0)} 78%)` });
    }
  })();
  const effSrc = effectSvg(effect, W, H, paperBase ? INK : edition === "manga" ? INK : primary, (paperBase ? 0.1 : 0.16) * (0.5 + it / 3), focal[0], focal[1], m.id * 7 + 3);
  const ornSrc = ornamentSvg(ornament, W, H, paperBase ? primary : mix(primary, "#ffffff", 0.35), secondary, 0.22 + it * 0.08, m.id * 13 + 5, focal[0], focal[1]);
  const tex = textureStyle(texture, paperBase ? INK : "#000000", it);
  const grain = texture === "grain" || texture === "papier" ? await grainSvg(W, H, it, texture === "papier") : null;

  /* Sceau du grade (secondaire) : emblème, nom, matière. */
  const Seal = ({ size }: { size: number }) => (!show.rank && !show.emblem) ? null : (
    <div style={{ display: "flex", alignItems: "center" }}>
      {show.emblem && rankLogo && (
        <div style={{ display: "flex", width: size, height: size, borderRadius: size, backgroundImage: metalGradient(metal, 135), alignItems: "center", justifyContent: "center", border: `3px solid ${INK}` }}>
          <div style={{ display: "flex", width: size - 14, height: size - 14, borderRadius: size, background: INK, alignItems: "center", justifyContent: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={rankLogo} width={size - 30} height={size - 30} alt="" style={{ width: size - 30, height: size - 30, objectFit: "contain" }} />
          </div>
        </div>
      )}
      {show.rank && (
        <div style={{ display: "flex", flexDirection: "column", marginLeft: show.emblem && rankLogo ? 10 : 0 }}>
          <div style={{ display: "flex", padding: "3px 10px", backgroundImage: metalGradient(metal, 90), color: INK, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: Math.round(size * 0.3), letterSpacing: 2, textTransform: "uppercase", border: `2px solid ${INK}` }}>{m.rank}</div>
        </div>
      )}
    </div>
  );

  const Header = ({ color = ink }: { color?: string }) => (
    <div style={{ position: "absolute", top: 44, left: 48, width: W - 96, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {show.logo && <div style={T(24, { color, opacity: 0.85 })}>GUILDE OTAKU</div>}
        {show.number && <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: 34, color: edition === "collector" ? metal[1] : color }}>{num}</div>}
        <div style={T(18, { color: hexA(color === INK ? INK : PAPER, 0.7), marginTop: 2 })}>{`${EDITION_LABEL[edition]} · ${FAMILY_LABEL[d.family]}`}</div>
      </div>
      <Seal size={84} />
    </div>
  );

  const titleLine = (color: string, size = 30) => (show.character && character) || (show.universe && universe) ? (
    <div style={T(size, { color, flexWrap: "wrap" })}>{[show.character && character, show.universe && universe].filter(Boolean).join(" · ")}</div>
  ) : null;

  const statsRow = (color: string, accent: string) => show.stats && stats.length ? (
    <div style={{ display: "flex" }}>
      {stats.map(([k, v]) => (
        <div key={k} style={{ display: "flex", alignItems: "baseline", marginRight: 22 }}>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, letterSpacing: 2, color: accent, marginRight: 8 }}>{k}</div>
          <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: 36, color }}>{String(v)}</div>
        </div>
      ))}
    </div>
  ) : null;

  const powersBlock = (color: string, accent: string, width: number) => show.powers && pv ? (
    <div style={{ display: "flex", width }}>
      {([["BANKAI", pv.bankai], ["TERRITOIRE", pv.domaine]] as const).map(([k, p], i) => (
        <div key={k} style={{ display: "flex", flexDirection: "column", width: (width - 24) / 2, marginLeft: i ? 24 : 0, paddingLeft: 14, borderLeft: `5px solid ${accent}` }}>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 20, letterSpacing: 3, color: accent }}>{k}</div>
          <div style={T(30, { color, lineHeight: 1.05 })}>{cut(p.nom, 26)}</div>
          <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 21, color: hexA(color === INK ? INK : PAPER, 0.75) }}>{cut(p.sens, 38)}</div>
        </div>
      ))}
    </div>
  ) : null;

  const specialLine = (color: string, accent: string) => show.special && special ? (
    <div style={{ display: "flex", alignItems: "baseline" }}>
      <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 20, letterSpacing: 3, color: accent, marginRight: 10 }}>ATTAQUE SPÉCIALE</div>
      <div style={T(28, { color })}>{cut(special, 30)}</div>
    </div>
  ) : null;

  const awardsRow = (accent: string) => show.awards && awards.length ? (
    <div style={{ display: "flex", flexWrap: "wrap" }}>
      {awards.slice(0, edition === "awards" ? 4 : 2).map((a, i) => (
        <div key={i} style={{ display: "flex", marginRight: 10, marginBottom: 8, padding: "4px 12px", background: i === 0 ? GOLD : "transparent", color: i === 0 ? INK : accent, border: `3px solid ${GOLD}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, textTransform: "uppercase" }}>{cut(awardText(a), 30)}</div>
      ))}
    </div>
  ) : null;

  const quoteBlock = (color: string, size = 26) => show.quote && quote ? (
    <div style={{ display: "flex", fontFamily: TF === "cormorant" || TF === "playfair" ? FONT_FAMILY(TF) : "Barlow", fontWeight: 500, fontSize: size, lineHeight: 1.3, color }}>{`« ${quote} »`}</div>
  ) : null;

  const insetReal = (x: number, y: number, w: number, rot: number) => second ? (
    <div style={{ position: "absolute", left: x, top: y, display: "flex", flexDirection: "column", padding: 10, paddingBottom: 30, background: PAPER, border: `3px solid ${INK}`, transform: `rotate(${rot}deg)`, boxShadow: `10px 10px 0 ${hexA(INK, 0.8)}` }}>
      <Photo pic={second} w={w} h={Math.round(w * 1.18)} focus={focusSecond} zoom={1} />
      <div style={{ position: "absolute", left: 10, bottom: 4, display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 18, letterSpacing: 3, color: INK }}>RÉEL</div>
    </div>
  ) : null;

  /* ------------------------------------------------------------ Compositions */
  let body: React.ReactElement;
  const inner = W - 96;

  if (composition === "affiche") {
    const ph = Math.round(H * 0.8);
    const ns = Math.round(fitName(m.name, NF, inner, 150, d.tracking) * d.size);
    body = (
      <>
        <div style={{ position: "absolute", top: 0, left: 0, display: "flex" }}><Photo pic={main} w={W} h={ph} focus={focusMain} zoom={d.zoom} /></div>
        {layer({ backgroundImage: `linear-gradient(0deg, ${bg} 0%, ${hexA(bg, 0.96)} ${Math.round((1 - ph / H) * 100 + 12)}%, ${hexA(bg, 0)} 62%)` })}
        {layer({ backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0.7)} 0%, ${hexA(INK, 0)} 20%)` })}
        {insetReal(W - 300, Math.round(H * 0.42), 220, 4)}
        <div style={{ position: "absolute", left: 48, width: W - 96, bottom: 56, display: "flex", flexDirection: "column" }}>
          {titleLine(primary === bg ? PAPER : mix(primary, PAPER, 0.35), 30)}
          {show.name && <div style={{ ...nameStyle(ns), color: d.typoColor ?? PAPER, marginTop: 6 }}>{nameText}</div>}
          <div style={{ display: "flex", height: 8, width: 220, background: primary, marginTop: 16, marginBottom: 18 }} />
          {powersBlock(PAPER, mix(primary, PAPER, 0.25), inner)}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
            {statsRow(PAPER, mix(primary, PAPER, 0.3))}
            {awardsRow(GOLD)}
          </div>
          {specialLine(PAPER, primary)}
        </div>
      </>
    );
  } else if (composition === "arche") {
    const aw = W - 240, ah = Math.round(H * (ratio === "23" ? 0.55 : 0.5)), ax = 120, ay = 150;
    const ns = Math.round(fitName(m.name, NF, inner - 40, 120, d.tracking) * d.size);
    body = (
      <>
        {ornSrc && img(ornSrc)}
        {edition === "awards" && img(laurelSvg(W, Math.round(ah * 1.3), GOLD), { top: ay - 70, height: Math.round(ah * 1.3) })}
        <div style={{ position: "absolute", left: ax - 10, top: ay - 10, display: "flex", width: aw + 20, height: ah + 20, borderTopLeftRadius: (aw + 20) / 2, borderTopRightRadius: (aw + 20) / 2, backgroundImage: metalGradient(edition === "awards" ? ["#7a5a14", "#f3d98a", "#a67c22"] : [mix(primary, INK, 0.4), mix(primary, "#ffffff", 0.55), primary], 135) }} />
        <div style={{ position: "absolute", left: ax, top: ay, display: "flex" }}><Photo pic={main} w={aw} h={ah} focus={focusMain} zoom={d.zoom} radius={aw / 2} /></div>
        {insetReal(W - 270, ay + ah - 190, 170, 5)}
        <div style={{ position: "absolute", left: 48, width: W - 96, top: ay + ah + 26, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", padding: "10px 34px", background: edition === "awards" ? GOLD : primary, border: `4px solid ${INK}`, boxShadow: `8px 8px 0 ${INK}`, maxWidth: inner, justifyContent: "center" }}>
            {show.name && <div style={{ ...nameStyle(ns), color: d.typoColor ?? onAccent(edition === "awards" ? GOLD : primary), textShadow: "none", justifyContent: "center", textAlign: "center" }}>{nameText}</div>}
          </div>
          <div style={{ display: "flex", marginTop: 14 }}>{titleLine(ink, 28)}</div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 18, width: inner }}>
            {edition === "awards" ? awardsRow(GOLD) : powersBlock(ink, mix(primary, ink, 0.2), inner - 60)}
            <div style={{ display: "flex", marginTop: 16, justifyContent: "center" }}>{statsRow(ink, primary)}</div>
            {edition !== "awards" && <div style={{ display: "flex", marginTop: 8 }}>{awardsRow(GOLD)}</div>}
          </div>
        </div>
      </>
    );
  } else if (composition === "diagonale") {
    const ph = Math.round(H * (ratio === "23" ? 0.79 : 0.74));
    const ns = Math.round(fitName(m.name, NF, inner - 60, 130, d.tracking) * d.size);
    const capBg = edition === "manga" ? PAPER : primary;
    body = (
      <>
        <div style={{ position: "absolute", top: 0, left: 0, display: "flex" }}><Photo pic={main} w={W} h={ph} focus={focusMain} zoom={d.zoom} /></div>
        {layer({ height: 260, backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0.75)} 0%, ${hexA(INK, 0)} 100%)` })}
        {img(svg(W, H, `<polygon points="0,${ph - 160} ${W},${ph - 320} ${W},${H} 0,${H}" fill="${bg}"/><polyline points="0,${ph - 160} ${W},${ph - 320}" stroke="${INK}" stroke-width="10" fill="none"/>`))}
        {edition === "manga" && tex && layer({ ...tex, top: ph - 320, height: H - ph + 320 })}
        {/* Placé par « left » : dans ce calque, Satori ignore « right » et le médaillon disparaissait. */}
        {second && (
          <div style={{ position: "absolute", left: W - 56 - 262, top: ph - 300, display: "flex", border: `6px solid ${INK}`, transform: "rotate(3deg)", boxShadow: `10px 10px 0 ${INK}` }}>
            <Photo pic={second} w={250} h={300} focus={focusSecond} zoom={1} />
          </div>
        )}
        <div style={{ position: "absolute", left: 40, top: ph - 210, display: "flex", padding: "12px 26px", background: capBg, border: `5px solid ${INK}`, transform: "rotate(-6deg)", boxShadow: `10px 10px 0 ${INK}`, maxWidth: second ? W - 380 : W - 100 }}>
          {show.name && <div style={{ ...nameStyle(Math.min(ns, second ? 110 : 130)), color: d.typoColor ?? onAccent(capBg), textShadow: d.outline ? nameStyle(ns).textShadow : `5px 5px 0 ${hexA(INK, 0.25)}` }}>{nameText}</div>}
        </div>
        <div style={{ position: "absolute", left: 48, width: W - 96, bottom: 52, display: "flex", flexDirection: "column" }}>
          {titleLine(ink, 30)}
          <div style={{ display: "flex", marginTop: 14 }}>{powersBlock(ink, edition === "manga" ? INK : primary, inner)}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            {statsRow(ink, edition === "manga" ? INK : primary)}
            {awardsRow(paperBase ? INK : GOLD)}
          </div>
        </div>
      </>
    );
  } else if (composition === "cinema") {
    const bar = Math.round(H * 0.1), band = Math.round(H * (ratio === "23" ? 0.53 : 0.47));
    const ns = Math.round(fitName(m.name, NF, inner, 128, d.tracking, 1) * d.size);
    body = (
      <>
        {layer({ background: "#050507" })}
        <div style={{ position: "absolute", left: 0, top: bar, display: "flex" }}><Photo pic={main} w={W} h={band} focus={focusMain} zoom={d.zoom} /></div>
        {layer({ top: bar, height: band, backgroundImage: `linear-gradient(90deg, ${hexA(primary, 0.28)} 0%, ${hexA(INK, 0)} 40%, ${hexA(INK, 0)} 70%, ${hexA(secondary, 0.25)} 100%)` })}
        <div style={{ position: "absolute", left: 48, width: W - 96, top: Math.round(bar / 2) - 12, display: "flex", justifyContent: "center" }}>
          <div style={T(22, { color: hexA(PAPER, 0.7), letterSpacing: 12 })}>UNE PRODUCTION GUILDE OTAKU</div>
        </div>
        {second && (
          <div style={{ position: "absolute", left: W - 48 - 208, top: bar + band - 196, display: "flex", flexDirection: "column", border: `4px solid ${PAPER}`, background: PAPER, boxShadow: `10px 10px 0 ${hexA(INK, 0.85)}` }}>
            <Photo pic={second} w={200} h={240} focus={focusSecond} zoom={1} />
            <div style={{ display: "flex", justifyContent: "center", padding: "4px 0 2px", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 18, letterSpacing: 4, color: INK }}>RÉEL</div>
          </div>
        )}
        <div style={{ position: "absolute", left: 48, width: W - 96, top: bar + band + 28, height: H - 2 * bar - band - 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          {show.name && <div style={{ ...nameStyle(ns), color: d.typoColor ?? PAPER, justifyContent: "center", textAlign: "center" }}>{nameText}</div>}
          <div style={{ display: "flex", height: 3, width: 180, background: primary, marginTop: 18, marginBottom: 18 }} />
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
            {[
              show.character && character ? ["DANS LE RÔLE DE", character] : null,
              show.universe && universe ? ["UNIVERS", universe] : null,
              show.powers && pv ? ["TECHNIQUE", pv.bankai.nom] : null,
            ].filter((x): x is [string, string] => !!x).map(([k, v]) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", margin: "0 22px 12px" }}>
                <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 18, letterSpacing: 5, color: hexA(PAPER, 0.6) }}>{k}</div>
                <div style={T(30, { color: PAPER })}>{cut(v, 28)}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", marginTop: 8 }}>{statsRow(PAPER, primary)}</div>
        </div>
        {layer({ top: H - bar, height: bar, background: "#050507" })}
        <div style={{ position: "absolute", left: 48, width: W - 96, bottom: Math.round(bar / 2) - 10, display: "flex", justifyContent: "center" }}>{awardsRow(GOLD)}</div>
      </>
    );
  } else if (composition === "editorial") {
    const pw = Math.round(W * 0.56), ph = Math.round(H * 0.68), px = W - pw - 48, py = 150;
    const colW = W - pw - 48 - 48 - 34;
    const ns = Math.round(fitName(m.name, NF, colW, 112, d.tracking, 3) * d.size);
    body = (
      <>
        {ornSrc && img(ornSrc)}
        <div style={{ position: "absolute", left: px, top: py, display: "flex", border: `3px solid ${INK}`, boxShadow: `14px 14px 0 ${primary}` }}><Photo pic={main} w={pw} h={ph} focus={focusMain} zoom={d.zoom} /></div>
        {second && (
          <div style={{ position: "absolute", left: px - 70, top: py + ph - 170, display: "flex", border: `3px solid ${INK}`, padding: 8, background: PAPER }}>
            <Photo pic={second} w={150} h={170} focus={focusSecond} zoom={1} />
          </div>
        )}
        <div style={{ position: "absolute", left: 48, top: py, width: colW, display: "flex", flexDirection: "column" }}>
          <div style={T(24, { color: primary === "#f4efe4" ? INK : mix(primary, INK, 0.35) })}>{universe && show.universe ? universe : "Portrait"}</div>
          {show.name && <div style={{ ...nameStyle(ns), color: d.typoColor ?? INK, marginTop: 10, textShadow: "none" }}>{nameText}</div>}
          <div style={{ display: "flex", height: 4, width: 90, background: primary, marginTop: 18, marginBottom: 18 }} />
          {show.character && character && <div style={T(28, { color: INK })}>{`Dans le rôle de ${character}`}</div>}
          <div style={{ display: "flex", marginTop: 16 }}>{quoteBlock(hexA(INK, 0.85), 25)}</div>
        </div>
        <div style={{ position: "absolute", left: 48, width: W - 96, top: py + ph + 40, display: "flex", flexDirection: "column" }}>
          {powersBlock(INK, mix(primary, INK, 0.25), inner)}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            {statsRow(INK, mix(primary, INK, 0.25))}
            {awardsRow(INK)}
          </div>
        </div>
      </>
    );
  } else {
    // Carte de joueur : bandeau, portrait encadré, panneau de données.
    const band = 150, ph = Math.round(H * (ratio === "23" ? 0.5 : 0.44));
    const ns = Math.round(fitName(m.name, NF, inner - 220, 96, d.tracking, 1) * d.size);
    const neon = frame === "neon";
    body = (
      <>
        {effSrc && img(effSrc)}
        <div style={{ position: "absolute", left: 0, top: 130, width: W, height: band, display: "flex", backgroundImage: `linear-gradient(100deg, ${primary} 0%, ${primary} 62%, ${secondary} 62%, ${secondary} 100%)`, alignItems: "center", paddingLeft: 48, paddingRight: 48, borderTop: `5px solid ${INK}`, borderBottom: `5px solid ${INK}` }}>
          {show.name && <div style={{ ...nameStyle(ns), color: d.typoColor ?? onAccent(primary), textShadow: d.outline ? nameStyle(ns).textShadow : "none" }}>{nameText}</div>}
        </div>
        <div style={{ position: "absolute", left: 48, top: 130 + band + 30, display: "flex", border: `6px solid ${neon ? primary : PAPER}`, boxShadow: neon ? `0 0 0 4px ${INK}, 0 0 0 9px ${secondary}` : `12px 12px 0 ${INK}` }}>
          <Photo pic={main} w={inner - 12} h={ph} focus={focusMain} zoom={d.zoom} />
        </div>
        {insetReal(W - 260, 130 + band + ph - 170, 170, -4)}
        <div style={{ position: "absolute", left: 48, width: W - 96, top: 130 + band + ph + 70, display: "flex", flexDirection: "column" }}>
          {titleLine(ink, 30)}
          {show.stats && stats.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
              {stats.map(([k, v]) => (
                <div key={k} style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ display: "flex", width: 70, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 26, letterSpacing: 2, color: primary }}>{k}</div>
                  <div style={{ display: "flex", width: inner - 170, height: 22, background: hexA(ink === INK ? INK : PAPER, 0.14), border: `2px solid ${hexA(ink === INK ? INK : PAPER, 0.4)}` }}>
                    <div style={{ display: "flex", width: Math.round(((inner - 174) * Math.min(100, v)) / 100), height: 18, backgroundImage: `linear-gradient(90deg, ${secondary}, ${primary})` }} />
                  </div>
                  <div style={{ display: "flex", width: 90, justifyContent: "flex-end", fontFamily: "Dela Gothic One", fontSize: 30, color: ink }}>{String(v)}</div>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", marginTop: 8 }}>{specialLine(ink, primary) ?? powersBlock(ink, primary, inner)}</div>
          <div style={{ display: "flex", marginTop: 12 }}>{awardsRow(GOLD)}</div>
        </div>
      </>
    );
  }

  /* ------------------------------------------------------------ Cadre et finitions */
  const F = edition === "signature" ? 34 : edition === "collector" ? 20 : 14;
  const frameLayer = (() => {
    if (edition === "signature") return layer({ border: `${F}px solid ${PAPER}`, boxShadow: `inset 0 0 0 4px ${GOLD}` });
    if (edition === "collector") return (
      <>
        {layer({ border: `${F}px solid transparent`, backgroundImage: "linear-gradient(125deg, #ff5fb0, #ffe35a, #5cffc8, #5c8cff, #d96bff, #ff5fb0)" })}
        {layer({ top: F, left: F, width: W - 2 * F, height: H - 2 * F, border: `4px solid ${metal[1]}` })}
      </>
    );
    switch (frame) {
      case "metal": return (
        <>
          {layer({ height: F, backgroundImage: metalGradient(metal, 90) })}
          {layer({ top: H - F, height: F, backgroundImage: metalGradient(metal, 90) })}
          {layer({ width: F, backgroundImage: metalGradient(metal, 180) })}
          {layer({ left: W - F, width: F, backgroundImage: metalGradient(metal, 180) })}
        </>
      );
      case "trait": return layer({ border: `${F}px solid ${INK}`, boxShadow: `inset 0 0 0 4px ${primary}` });
      case "double": return (
        <>
          {layer({ top: 18, left: 18, width: W - 36, height: H - 36, border: `3px solid ${edition === "awards" ? GOLD : mix(primary, "#ffffff", 0.4)}` })}
          {layer({ top: 28, left: 28, width: W - 56, height: H - 56, border: `1.5px solid ${edition === "awards" ? GOLD : mix(primary, "#ffffff", 0.4)}` })}
        </>
      );
      case "ornement": return (
        <>
          {layer({ top: 18, left: 18, width: W - 36, height: H - 36, border: `2px solid ${mix(primary, "#ffffff", 0.45)}` })}
          {img(cornerSvg(W - 36, H - 36, mix(primary, "#ffffff", 0.45)), { top: 18, left: 18, width: W - 36, height: H - 36 })}
        </>
      );
      case "neon": return (
        <>
          {layer({ border: `6px solid ${primary}` })}
          {layer({ top: 14, left: 14, width: W - 28, height: H - 28, border: `2px solid ${secondary}` })}
        </>
      );
      default: return null;
    }
  })();

  // Fond plein sous la composition : la transparence ne concerne que les coins arrondis.
  const radius = opts.alpha ? 46 : 0;
  // Le frame collector (dégradé derrière) doit rester sous le contenu : on le dessine en premier.
  const collectorUnder = edition === "collector";

  const tree = (
    <div style={{ position: "relative", display: "flex", width: W, height: H, background: opts.alpha ? "transparent" : bg, overflow: "hidden", borderRadius: radius }}>
      <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", background: bg, borderRadius: radius }} />
      {collectorUnder && frameLayer}
      <div style={{ position: "absolute", top: collectorUnder ? F : 0, left: collectorUnder ? F : 0, width: collectorUnder ? W - 2 * F : W, height: collectorUnder ? H - 2 * F : H, display: "flex", overflow: "hidden", background: bg }}>
        <div style={{ position: "relative", display: "flex", width: W, height: H, marginLeft: collectorUnder ? -F : 0, marginTop: collectorUnder ? -F : 0 }}>
          {bgLayer}
          {composition !== "cadre" && effSrc && img(effSrc)}
          {tex && !(edition === "manga") && layer(tex)}
          {composition !== "arche" && composition !== "editorial" && ornSrc && img(ornSrc)}
          {body}
          {grain && img(grain)}
          {edition === "anniversaire" && img(buntingSvg(W, [primary, GOLD, secondary, PAPER]), { height: 100, top: 0 })}
          {edition === "anniversaire" && m.birthday && (
            <div style={{ position: "absolute", left: 0, width: W, top: composition === "affiche" ? Math.round(H * 0.5) : 104, display: "flex", justifyContent: "center" }}>
              <div style={{ display: "flex", padding: "8px 26px", background: GOLD, color: INK, border: `4px solid ${INK}`, transform: "rotate(-3deg)", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 34, letterSpacing: 3, textTransform: "uppercase" }}>{`Anniversaire · ${m.birthday}`}</div>
            </div>
          )}
          {edition === "signature" && (
            <div style={{ position: "absolute", left: 70, width: W - 140, top: Math.round(H * 0.6), display: "flex", justifyContent: "flex-start", transform: "rotate(-8deg)" }}>
              <div style={{ display: "flex", ...fontCss(signChoice.font), fontSize: 92, color: GOLD, textShadow: `3px 3px 0 ${INK}` }}>{m.name}</div>
            </div>
          )}
          {edition === "signature" && (
            <div style={{ position: "absolute", left: 60, bottom: Math.round(H * 0.33), display: "flex", width: 120, height: 120, borderRadius: 120, backgroundImage: metalGradient(["#8a6414", "#ffe7a3", "#b8861f"], 135), border: `3px solid ${INK}`, alignItems: "center", justifyContent: "center", transform: "rotate(-12deg)" }}>
              <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 19, letterSpacing: 2, color: INK }}>SIGNATURE</div>
            </div>
          )}
          {composition !== "cinema" && <Header color={composition === "affiche" || composition === "diagonale" ? PAPER : ink} />}
          {!collectorUnder && frameLayer}
        </div>
      </div>
      {edition === "collector" && (
        <div style={{ position: "absolute", right: 46, bottom: 40, display: "flex", padding: "4px 12px", backgroundImage: metalGradient(metal, 90), border: `2px solid ${INK}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 20, letterSpacing: 3, color: INK }}>{`COLLECTOR · ${num}`}</div>
      )}
    </div>
  );

  const image = await ogResponse(tree, W, H, scale, fonts);
  return { image, info: { family: d.family, familySource: d.familySource, edition, fontFallbacks, lowRes, primary: d.primary, secondary: d.secondary } };
}

function FONT_FAMILY(f: CardFont): string { return fontCss(f).fontFamily; }

// Bibliothèque graphique des exports : les mêmes dessins que le site (cercle magique, marques
// de grade, matières) convertis en images SVG autonomes pour le moteur de rendu, plus les
// textures d'impression (papier, trame, lignes de vitesse). Tout est dessiné ici : aucune
// image tierce. Les SVG sont vectoriels : ils restent nets en haute définition.
import { createElement } from "react";
import CercleMagique, { RANK_POINTS } from "../../app/components/guilde/CercleMagique";
import { RANK_GLYPHS } from "../../app/components/guilde/glyphs";
import { svgText } from "../og/marks";
import type { FieldMotif, FrameTexture } from "../guilde-materials";

export const INK = "#0d0c10";
export const PAPER = "#f4efe4";
export const GOLD = "#c9a84c";
export const HANKO = "#d7332b";

export const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const wrap = (w: number, h: number, body: string, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>`;

/** Cercle magique de la Guilde (dessin du site), branches selon le grade, couleur au choix. */
export function circleUri(rank: string, seed: number, color: string, stroke = 1): string {
  const el = createElement(CercleMagique, { points: RANK_POINTS[rank] ?? 6, seed });
  const svg = svgText(el).replace("<svg", `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"`).replaceAll("currentColor", color);
  return svgUri(stroke === 1 ? svg : svg.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${(+w * stroke).toFixed(2)}"`));
}

/** Marque de guilde du grade, pleine, d'une couleur (sans médaillon). */
export function glyphUri(rank: string, color: string, bg = "none"): string | null {
  const g = RANK_GLYPHS[rank];
  if (!g) return null;
  return svgUri(wrap(100, 100, `<g fill="${color}">${svgText(g)}</g>`).replaceAll("var(--sc-bg)", bg).replaceAll("currentColor", color));
}

/** Motif du champ de l'arche (même vocabulaire que mage-card.css), en blanc translucide. */
export function fieldUri(motif: FieldMotif, w: number, h: number, seed = 1): string {
  const white = (a: number) => `rgba(255,255,255,${a})`;
  let body = "";
  const cx = w / 2, cy = h * 0.44;
  if (motif === "rayons" || motif === "aube") {
    const oy = motif === "aube" ? h : cy, n = motif === "aube" ? 30 : 36, R = Math.hypot(w, h) * 1.2;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n * 0.32;
      body += `<path d="M${cx} ${oy} L${cx + R * Math.cos(a0)} ${oy + R * Math.sin(a0)} L${cx + R * Math.cos(a1)} ${oy + R * Math.sin(a1)} Z" fill="${white(0.22)}"/>`;
    }
  } else if (motif === "damas") {
    body = `<defs><pattern id="d" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="13" cy="13" r="3" fill="${white(0.28)}"/><path d="M0 13 Q6.5 6 13 0 M13 26 Q19.5 19 26 13" stroke="${white(0.14)}" fill="none" stroke-width="1.2"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#d)"/>`;
  } else if (motif === "hachures") {
    // Traits explicites (un motif répété tourné est très lent à rendre en grand).
    let d = "";
    for (let c = -h; c < w; c += 10) d += `M${c} 0 L${c + h} ${h} `;
    body = `<path d="${d}" stroke="rgba(0,0,0,.16)" stroke-width="1.6"/>`;
  } else if (motif === "etoiles") {
    let r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < Math.round((w * h) / 2600); i++) {
      const x = rnd() * w, y = rnd() * h * 0.85, s = 0.6 + rnd() * 1.8;
      body += s > 2 ? `<path d="M${x} ${y - s * 2.4} L${x + s * 0.5} ${y} L${x} ${y + s * 2.4} L${x - s * 0.5} ${y} Z M${x - s * 2.4} ${y} L${x} ${y - s * 0.5} L${x + s * 2.4} ${y} L${x} ${y + s * 0.5} Z" fill="#fff"/>` : `<circle cx="${x}" cy="${y}" r="${s * 0.7}" fill="${white(0.5 + rnd() * 0.5)}"/>`;
    }
    body = `<rect width="${w}" height="${h * 0.7}" fill="rgba(20,10,60,.5)"/>` + body;
  } else if (motif === "irise") {
    body = `<path d="M${-w * 0.2} ${h * 0.9} L${w * 0.35} 0 L${w * 0.55} 0 L0 ${h * 1.05} Z" fill="${white(0.3)}"/><path d="M${w * 0.15} ${h} L${w * 0.75} 0 L${w * 0.82} 0 L${w * 0.25} ${h} Z" fill="rgba(255,230,160,.28)"/>`;
  } else if (motif === "niveaux") {
    for (let i = 1; i < 16; i++) body += `<ellipse cx="${w * 0.3}" cy="${h * 0.7}" rx="${i * 26}" ry="${i * 21}" fill="none" stroke="${white(0.2)}" stroke-width="1.4"/>`;
  } else if (motif === "brume") {
    body = `<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${w / 18}"/></filter><g filter="url(#b)"><ellipse cx="${w * 0.3}" cy="${h * 0.7}" rx="${w * 0.4}" ry="${h * 0.14}" fill="${white(0.45)}"/><ellipse cx="${w * 0.75}" cy="${h * 0.3}" rx="${w * 0.35}" ry="${h * 0.1}" fill="${white(0.35)}"/></g>`;
  }
  return svgUri(wrap(w, h, body));
}

/** Papier : fibres et grain (bruit fractal), teinte au choix ; taches légères pour le parchemin. */
export function paperUri(w: number, h: number, base: string, opts: { seed?: number; stains?: boolean; fiber?: number } = {}): string {
  const { seed = 3, stains = false, fiber = 0.35 } = opts;
  const stain = stains
    ? `<filter id="s" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${(2.2 / Math.max(w, h)).toFixed(5)}" numOctaves="3" seed="${seed + 7}"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .12  0 0 0 -2.2 1.25"/></filter><rect width="${w}" height="${h}" filter="url(#s)" opacity=".55"/>`
    : "";
  return svgUri(wrap(w, h, `<rect width="${w}" height="${h}" fill="${base}"/>${stain}<filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75 .22" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .12  0 0 0 ${fiber} 0"/></filter><rect width="${w}" height="${h}" filter="url(#f)"/>`));
}

/** Trame manga (points réguliers), dégradée vers un bord par la taille des points, pas par l'opacité. */
export function toneUri(w: number, h: number, color = INK, opts: { step?: number; max?: number; fade?: "none" | "down" | "up" | "radial" } = {}): string {
  const { step = 9, max = 0.42, fade = "none" } = opts;
  let dots = "";
  for (let y = step / 2; y < h; y += step) {
    for (let x = ((y / step) % 2 ? step / 2 : 0) + step / 4; x < w; x += step) {
      const t = fade === "down" ? y / h : fade === "up" ? 1 - y / h : fade === "radial" ? Math.min(1, Math.hypot(x - w / 2, y - h / 2) / (Math.min(w, h) * 0.62)) : 1;
      const r = step * max * t;
      if (r > 0.35) dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}"/>`;
    }
  }
  return svgUri(wrap(w, h, `<g fill="${color}">${dots}</g>`));
}

/** Lignes de vitesse concentriques (focus manga) autour d'un point, en traits effilés. */
export function speedUri(w: number, h: number, cx: number, cy: number, opts: { color?: string; n?: number; inner?: number; seed?: number } = {}): string {
  const { color = INK, n = 120, inner = 0.28, seed = 5 } = opts;
  let r = seed * 7919;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const R = Math.hypot(w, h);
  let body = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.04, spread = 0.004 + rnd() * 0.012;
    const r0 = Math.min(w, h) * (inner + rnd() * 0.18);
    const x0 = cx + r0 * Math.cos(a), y0 = cy + r0 * Math.sin(a);
    body += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} L${(cx + R * Math.cos(a - spread)).toFixed(1)} ${(cy + R * Math.sin(a - spread)).toFixed(1)} L${(cx + R * Math.cos(a + spread)).toFixed(1)} ${(cy + R * Math.sin(a + spread)).toFixed(1)} Z"/>`;
  }
  return svgUri(wrap(w, h, `<g fill="${color}">${body}</g>`));
}

/** Lignes d'action parallèles (fond de case qui file), inclinées. */
export function actionLinesUri(w: number, h: number, angle = -18, color = INK, seed = 2): string {
  let r = seed * 104729;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  let body = "";
  for (let y = -h; y < h * 2; y += 7 + rnd() * 9) body += `<rect x="${-w} " y="${y.toFixed(1)}" width="${w * 3}" height="${(0.6 + rnd() * 2.2).toFixed(2)}"/>`;
  return svgUri(wrap(w, h, `<g fill="${color}" transform="rotate(${angle} ${w / 2} ${h / 2})">${body}</g>`));
}

/**
 * Grain du cadre propre à la matière du grade, posé sur le dégradé métallique. Seule la bande du
 * cadre est visible (le panneau papier couvre le centre) : les motifs sont donc denses et fins.
 * `band` = épaisseur du cadre, pour les coutures du cuir.
 */
export function frameTexUri(tex: FrameTexture, w: number, h: number, band: number, seed = 1): string {
  let r = seed * 7919 + 17;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const inBand = (x: number, y: number) => x < band + 6 || y < band + 6 || x > w - band - 6 || y > h - band - 6;
  let body = "";
  if (tex === "brosse" || tex === "argent") {
    // Métal brossé : traits horizontaux fins de valeur variable, puis deux reflets francs en biais.
    for (let y = 0; y < h; y += 2.2) {
      const a = rnd();
      if (a < 0.55) continue;
      body += `<rect x="0" y="${y.toFixed(1)}" width="${w}" height="${(0.6 + rnd() * 0.9).toFixed(2)}" fill="${a > 0.8 ? "rgba(255,255,255,.32)" : "rgba(60,40,0,.14)"}"/>`;
    }
    body += `<path d="M${w * 0.1} 0 L${w * 0.24} 0 L${w * 0.24 - h * 0.5} ${h} L${w * 0.1 - h * 0.5} ${h} Z" fill="rgba(255,255,255,.22)"/>`;
    body += `<path d="M${w * 0.78} 0 L${w * 0.82} 0 L${w * 0.82 - h * 0.5} ${h} L${w * 0.78 - h * 0.5} ${h} Z" fill="rgba(255,255,255,.3)"/>`;
  } else if (tex === "patine") {
    // Bronze : taches de vert-de-gris et piqûres sombres.
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = rnd() * h;
      if (!inBand(x, y)) continue;
      body += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(6 + rnd() * 18).toFixed(0)}" ry="${(4 + rnd() * 10).toFixed(0)}" fill="rgba(70,120,100,${(0.12 + rnd() * 0.16).toFixed(2)})"/>`;
    }
    for (let i = 0; i < 400; i++) { const x = rnd() * w, y = rnd() * h; if (inBand(x, y)) body += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.8 + rnd()).toFixed(1)}" fill="rgba(40,20,0,.35)"/>`; }
  } else if (tex === "etoiles") {
    // Poussière d'étoiles incrustée : points et petites croix lumineuses.
    for (let i = 0; i < 520; i++) {
      const x = rnd() * w, y = rnd() * h;
      if (!inBand(x, y)) continue;
      const s = rnd();
      body += s > 0.9
        ? `<path d="M${x} ${y - 6} L${x + 1.2} ${y} L${x} ${y + 6} L${x - 1.2} ${y} Z M${x - 6} ${y} L${x} ${y - 1.2} L${x + 6} ${y} L${x} ${y + 1.2} Z" fill="rgba(255,255,255,.95)"/>`
        : s < 0.45
          ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + s * 1.6).toFixed(1)}" fill="rgba(30,26,80,${(0.25 + s * 0.4).toFixed(2)})"/>`
          : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.7 + s * 1.3).toFixed(1)}" fill="rgba(255,255,255,${(0.45 + s * 0.5).toFixed(2)})"/>`;
    }
  } else if (tex === "laque") {
    // Laque : surface lisse, deux larges bandes de brillance et un fil de lumière.
    body += `<path d="M${-h * 0.2} ${h * 0.55} L${w * 0.55} ${-h * 0.05} L${w * 0.7} ${-h * 0.05} L${-h * 0.05} ${h * 0.7} Z" fill="rgba(255,255,255,.28)"/>`;
    body += `<path d="M${w * 0.3} ${h * 1.05} L${w * 1.1} ${h * 0.35} L${w * 1.1} ${h * 0.42} L${w * 0.38} ${h * 1.05} Z" fill="rgba(255,255,255,.2)"/>`;
    body += `<path d="M0 ${h * 0.82} L${w} ${h * 0.12}" stroke="rgba(255,255,255,.7)" stroke-width="2"/>`;
  } else if (tex === "email") {
    // Émail cloisonné : alvéoles hexagonales cernées d'un fil de métal clair.
    const R = 13, dx = R * Math.sqrt(3), dy = R * 1.5;
    let d = "";
    for (let row = 0, y = 0; y < h + R; row++, y += dy) for (let x = row % 2 ? dx / 2 : 0; x < w + R; x += dx) {
      if (!inBand(x, y)) continue;
      for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k + Math.PI / 6; d += `${k ? "L" : "M"}${(x + R * Math.cos(a)).toFixed(1)} ${(y + R * Math.sin(a)).toFixed(1)} `; }
      d += "Z ";
    }
    body += `<path d="${d}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6"/><path d="${d}" fill="none" stroke="rgba(10,30,90,.25)" stroke-width="1" transform="translate(1 1.4)"/>`;
  } else if (tex === "cuir") {
    // Cuir : grain serré et couture en pointillés au milieu du cadre.
    for (let i = 0; i < 1400; i++) { const x = rnd() * w, y = rnd() * h; if (inBand(x, y)) body += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.8 + rnd() * 1.4).toFixed(1)}" fill="rgba(0,0,0,${(0.12 + rnd() * 0.12).toFixed(2)})"/>`; }
    const k = band / 2;
    body += `<rect x="${k}" y="${k}" width="${w - 2 * k}" height="${h - 2 * k}" rx="${k}" fill="none" stroke="rgba(255,248,220,.85)" stroke-width="2.6" stroke-dasharray="10 7"/>`;
  } else if (tex === "givre") {
    // Givre : cristaux à six branches, fins et blancs.
    for (let i = 0; i < 150; i++) {
      const x = rnd() * w, y = rnd() * h;
      if (!inBand(x, y)) continue;
      const L = 4 + rnd() * 10;
      let d = "";
      for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k + rnd() * 0.2; d += `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + L * Math.cos(a)).toFixed(1)} ${(y + L * Math.sin(a)).toFixed(1)} `; }
      body += `<path d="${d}" stroke="rgba(255,255,255,.8)" stroke-width="1.1"/>`;
    }
  }
  return svgUri(wrap(w, h, body));
}

/** Coin de cadre ciselé (volute originale), pour les quatre coins d'une carte. */
export function cornerUri(color: string, dark: string): string {
  const d = "M4 4 L46 4 C34 8 26 14 22 22 C14 26 8 34 4 46 Z M12 12 C20 12 26 16 28 22 C22 20 16 22 12 28 C10 22 10 16 12 12 Z M30 6 C34 14 42 16 50 14 M6 30 C14 34 16 42 14 50";
  return svgUri(wrap(56, 56, `<path d="${d}" fill="${color}" stroke="${dark}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="16" r="3.2" fill="${dark}"/>`));
}

/** Tampon circulaire (anneau double et étoiles) ; le texte est posé par-dessus en vrai texte. */
export function stampRingUri(color: string): string {
  let stars = "";
  for (const a of [0, 180]) { const x = 50 + 40 * Math.cos((a * Math.PI) / 180), y = 50 + 40 * Math.sin((a * Math.PI) / 180); stars += `<circle cx="${x}" cy="${y}" r="2.2" fill="${color}"/>`; }
  return svgUri(wrap(100, 100, `<g fill="none" stroke="${color}"><circle cx="50" cy="50" r="47" stroke-width="3.2"/><circle cx="50" cy="50" r="42" stroke-width="1.2"/><circle cx="50" cy="50" r="31" stroke-width="1.2"/></g>${stars}`));
}

/** Sceau de cire (forme irrégulière) à la couleur donnée. */
export function waxUri(color: string, seed = 1): string {
  let pts = "";
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, rr = 46 + ((i * 7 + seed * 3) % 5) - (i % 3 === 0 ? 3 : 0);
    pts += `${(50 + rr * Math.cos(a)).toFixed(1)},${(50 + rr * Math.sin(a)).toFixed(1)} `;
  }
  return svgUri(wrap(100, 100, `<polygon points="${pts}" fill="${color}"/><polygon points="${pts}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/><circle cx="50" cy="50" r="33" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="2.4"/><circle cx="50" cy="50" r="33" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1" transform="translate(-1 -1)"/>`));
}

/** Ruban adhésif translucide (pour fixer une photo au dossier). */
export function tapeUri(): string {
  return svgUri(wrap(120, 34, `<path d="M3 4 L117 1 L115 8 L119 15 L116 22 L119 30 L4 33 L7 26 L2 19 L6 12 Z" fill="rgba(236,226,190,.78)" stroke="rgba(120,100,60,.25)"/>`));
}

/** Contour de bulle de dialogue (ellipse et queue) : le texte est posé par-dessus. */
export function balloonUri(w: number, h: number, tail: { x: number; y: number }, color = "#fff", stroke = INK): string {
  const cx = w / 2, cy = h / 2, rx = w / 2 - 4, ry = h / 2 - 4;
  const a = Math.atan2(tail.y - cy, tail.x - cx), sp = 0.16;
  const p1 = [cx + rx * Math.cos(a - sp), cy + ry * Math.sin(a - sp)], p2 = [cx + rx * Math.cos(a + sp), cy + ry * Math.sin(a + sp)];
  return svgUri(wrap(w, h, `<path d="M${p1[0]} ${p1[1]} L${tail.x} ${tail.y} L${p2[0]} ${p2[1]}" fill="${color}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${stroke}" stroke-width="4"/><path d="M${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]}" stroke="${color}" stroke-width="6"/>`, ` overflow="visible"`));
}

/** Éclat (bulle de cri) en étoile irrégulière. */
export function burstUri(w: number, h: number, color = "#fff", stroke = INK, spikes = 18): string {
  let pts = "";
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2, out = i % 2 === 0, k = out ? 0.98 - ((i * 13) % 7) * 0.025 : 0.72;
    pts += `${(w / 2 + (w / 2 - 4) * k * Math.cos(a)).toFixed(1)},${(h / 2 + (h / 2 - 4) * k * Math.sin(a)).toFixed(1)} `;
  }
  return svgUri(wrap(w, h, `<polygon points="${pts}" fill="${color}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/>`));
}

/** Étoile pleine (distinctions). */
export function starUri(color: string): string {
  let pts = "";
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 19 : 48; pts += `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)} `; }
  return svgUri(wrap(100, 100, `<polygon points="${pts}" fill="${color}"/>`));
}

const rasterCache = new Map<string, Promise<string>>();
/** Texture SVG lourde (bruit fractal) rendue une fois en JPEG : le moteur la pose sans la recalculer. */
export function rasterized(svgDataUri: string, w: number, h: number, alpha = false): Promise<string> {
  const key = `${w}x${h}:${alpha}:${svgDataUri.length}:${svgDataUri.slice(-80)}`;
  let job = rasterCache.get(key);
  if (!job) {
    job = (async () => {
      const sharp = (await import("sharp")).default;
      const svg = Buffer.from(svgDataUri.split(",")[1], "base64");
      // Densité calculée pour dessiner le vecteur directement à la taille voulue (net, pas agrandi).
      // librsvg part de l'attribut width (sinon de la viewBox) : la densité vise exactement w px.
      const head = svg.toString("latin1", 0, 600);
      const vw = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(head)?.[1] ?? /viewBox="[-\d.]+ [-\d.]+ ([\d.]+)/.exec(head)?.[1] ?? w);
      const p = sharp(svg, { limitInputPixels: false, density: Math.min(2400, Math.max(1, (72 * w) / vw)) }).resize(Math.round(w), Math.round(h), { fit: "fill" });
      const out = alpha ? await p.png({ compressionLevel: 6 }).toBuffer() : await p.jpeg({ quality: 86 }).toBuffer();
      return `data:image/${alpha ? "png" : "jpeg"};base64,${out.toString("base64")}`;
    })();
    rasterCache.set(key, job);
    if (rasterCache.size > 40) rasterCache.delete(rasterCache.keys().next().value!);
  }
  return job;
}

const paperCache = new Map<string, Promise<string>>();
/**
 * Papier prêt à poser (JPEG) à la résolution de sortie, fabriqué avec le bruit natif de sharp :
 * fibres (bruit étiré à l'horizontale), grain fin et, pour le parchemin, taches de basse fréquence.
 */
export function paper(w: number, h: number, base: string, scale: number, opts: { seed?: number; stains?: boolean; fiber?: number } = {}): Promise<string> {
  // Le grain est fabriqué à 1 px par unité de mise en page puis agrandi : rapide, et assez fin.
  const outW = Math.round(w * scale), outH = Math.round(h * scale);
  const W = Math.round(w), H = Math.round(h);
  const { stains = false, fiber = 0.35, seed = 1 } = opts;
  const key = `${outW}x${outH}:${base}:${stains}:${fiber}:${seed % 4}`;
  let job = paperCache.get(key);
  if (!job) {
    job = (async () => {
      const sharp = (await import("sharp")).default;
      const n = parseInt(base.slice(1), 16);
      const noise = (cw: number, ch: number, sigma: number) => sharp({ create: { width: Math.max(2, cw), height: Math.max(2, ch), channels: 3, background: "#808080", noise: { type: "gaussian" as const, mean: 128, sigma } } }).greyscale();
      const fibers = await noise(Math.round(W / 7), Math.round(H / 1.6), 60).resize(W, H, { fit: "fill", kernel: "cubic" }).linear(1, 0).png().toBuffer();
      const grain = await noise(W, H, 22).png().toBuffer();
      const layers: { input: Buffer; blend: "soft-light" | "multiply" }[] = [
        { input: await sharp(fibers).ensureAlpha(Math.min(1, fiber * 1.4)).png().toBuffer(), blend: "soft-light" },
        { input: await sharp(grain).ensureAlpha(0.35).png().toBuffer(), blend: "soft-light" },
      ];
      if (stains) {
        const blot = await noise(9, 12, 90).resize(W, H, { fit: "fill", kernel: "cubic" }).blur(Math.max(2, W / 60)).linear(0.9, 30).png().toBuffer();
        layers.push({ input: await sharp(blot).ensureAlpha(0.42).png().toBuffer(), blend: "multiply" });
      }
      const out = await sharp({ create: { width: W, height: H, channels: 3, background: { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 } } })
        .composite(layers).png().toBuffer();
      const big = await sharp(out).resize(outW, outH, { kernel: "cubic" }).jpeg({ quality: 86 }).toBuffer();
      return `data:image/jpeg;base64,${big.toString("base64")}`;
    })();
    paperCache.set(key, job);
    if (paperCache.size > 24) paperCache.delete(paperCache.keys().next().value!);
  }
  return job;
}

/** Champ de l'arche en une image : lumière du grade, motif, cercle magique, découpe en arche. */
export function archFieldUri(w: number, h: number, o: { light: string; accent: string; deep: string; motif: FieldMotif; seed: number; rank: string; circle: string; rot: number }): string {
  const r = w / 2;
  const clip = `M0 ${h} L0 ${r} A${r} ${r} 0 0 1 ${w} ${r} L${w} ${h} Z`;
  const cs = w * 1.22, cx = w / 2, cy = h * 0.42;
  const motif = fieldUri(o.motif, w, h, o.seed);
  return svgUri(wrap(w, h, `<defs><clipPath id="a"><path d="${clip}"/></clipPath><radialGradient id="g" cx="50%" cy="42%" r="65%"><stop offset="0" stop-color="${o.light}"/><stop offset=".45" stop-color="${o.accent}"/><stop offset="1" stop-color="${o.deep}"/></radialGradient></defs><g clip-path="url(#a)"><rect width="${w}" height="${h}" fill="url(#g)"/><image href="${motif}" width="${w}" height="${h}"/><image href="${o.circle}" x="${cx - cs / 2}" y="${cy - cs / 2}" width="${cs}" height="${cs}" transform="rotate(${o.rot} ${cx} ${cy})"/></g>`, ` xmlns:xlink="http://www.w3.org/1999/xlink"`));
}

/** Dalle diagonale du grade (écran de statut) : aplat d'accent, liserés, étoiles semées. */
export function bandUri(w: number, h: number, pts: [number, number][], accent: string, edge: string, seed = 3): string {
  const poly = pts.map((p) => p.join(",")).join(" ");
  let r = seed * 7907;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  let stars = "";
  const xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  for (let i = 0; i < Math.round((w * h) / 9000); i++) {
    const x = x0 + rnd() * (x1 - x0), y = rnd() * h, s = 3 + rnd() * 7;
    stars += `<path d="M${x} ${y - s} L${x + s * 0.22} ${y - s * 0.22} L${x + s} ${y} L${x + s * 0.22} ${y + s * 0.22} L${x} ${y + s} L${x - s * 0.22} ${y + s * 0.22} L${x - s} ${y} L${x - s * 0.22} ${y - s * 0.22} Z" fill="rgba(0,0,0,${(0.12 + rnd() * 0.16).toFixed(2)})"/>`;
  }
  return svgUri(wrap(w, h, `<defs><clipPath id="c"><polygon points="${poly}"/></clipPath></defs><polygon points="${poly}" fill="${accent}"/><g clip-path="url(#c)">${stars}</g><polygon points="${poly}" fill="none" stroke="${edge}" stroke-width="6"/>`));
}


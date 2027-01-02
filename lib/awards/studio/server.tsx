// Rendu serveur (next/og) de la même composition que le studio : formes regroupées en calques
// SVG, images préparées par sharp (jaquettes entières, portraits recadrés sur le point focal).
import type { ReactElement } from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { cover, decoded } from "../assets";
import { renderPng } from "../render";
import { fontMeasure } from "./metrics";
import { layoutPoster, type FontKey, type Measure, type Op } from "./layout";
import type { PosterModel } from "./model";

const FILES: Record<FontKey, string> = { display: "DelaGothicOne-latin", black: "BarlowCondensed-Black", bold: "BarlowCondensed-Bold", body: "Barlow-Medium" };
const FAMILY: Record<FontKey, [string, number]> = { display: ["Dela Gothic One", 400], black: ["Barlow Condensed", 900], bold: ["Barlow Condensed", 700], body: ["Barlow", 500] };

let measureJob: Promise<Measure> | null = null;
export function serverMeasure(): Promise<Measure> {
  measureJob ??= Promise.all((Object.entries(FILES) as [FontKey, string][]).map(async ([k, f]) => [k, await readFile(join(process.cwd(), "assets/fonts", `${f}.ttf`))] as const))
    .then((all) => fontMeasure(Object.fromEntries(all) as Record<FontKey, Buffer>));
  measureJob.catch(() => { measureJob = null; });
  return measureJob;
}

const f1 = (n: number) => Math.round(n * 100) / 100;

function shape(op: Op, id: number): string {
  switch (op.t) {
    case "rect": return `<rect x="${f1(op.x)}" y="${f1(op.y)}" width="${f1(op.w)}" height="${f1(op.h)}" fill="${op.fill}" opacity="${op.opacity ?? 1}"${op.stroke ? ` stroke="${op.stroke}" stroke-width="${f1(op.sw ?? 1)}"` : ""}/>`;
    case "poly": return `<polygon points="${op.points.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ")}" fill="${op.fill}" opacity="${op.opacity ?? 1}"/>`;
    case "ring": return `<circle cx="${f1(op.cx)}" cy="${f1(op.cy)}" r="${f1(op.r)}" fill="none" stroke="${op.stroke}" stroke-width="${f1(op.sw)}" opacity="${op.opacity}"/>`;
    case "dots": return `<pattern id="d${id}" x="${f1(op.x)}" y="${f1(op.y)}" width="${f1(op.step)}" height="${f1(op.step)}" patternUnits="userSpaceOnUse"><circle cx="${f1(op.step / 2)}" cy="${f1(op.step / 2)}" r="${f1(op.r)}" fill="${op.fill}"/></pattern><rect x="${f1(op.x)}" y="${f1(op.y)}" width="${f1(op.w)}" height="${f1(op.h)}" fill="url(#d${id})" opacity="${op.opacity}"/>`;
    case "grad": return `<linearGradient id="g${id}" x1="0" y1="0" x2="${op.dir === "h" ? 1 : 0}" y2="${op.dir === "v" ? 1 : 0}">${op.stops.map(([at, c, a]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient><rect x="${f1(op.x)}" y="${f1(op.y)}" width="${f1(op.w)}" height="${f1(op.h)}" fill="url(#g${id})"/>`;
    default: return "";
  }
}

async function picture(op: Extract<Op, { t: "img" }>, origin: string, scale: number) {
  const box = { x: Math.round(op.x), y: Math.round(op.y), w: Math.max(2, Math.round(op.w)), h: Math.max(2, Math.round(op.h)) };
  if (op.src.startsWith("data:image/svg+xml")) return { ...box, src: op.src };
  const im = await decoded(op.src, origin, "image");
  if (op.fit === "cover") return { ...box, src: (await cover(im, box.w, box.h, { x: op.fx, y: op.fy, z: op.zoom }, scale)).src };
  // Jaquette entière : redimensionnement équivalent à object-fit: contain, aucun recadrage.
  const s = Math.min(box.w / im.w, box.h / im.h);
  const w = Math.max(2, Math.round(im.w * s)), h = Math.max(2, Math.round(im.h * s));
  const out = sharp(im.buf).resize(Math.min(im.w, Math.round(w * scale)), undefined, { kernel: "lanczos3" });
  const buf = await (im.alpha ? out.png() : out.jpeg({ quality: 92, chromaSubsampling: "4:4:4" })).toBuffer();
  return { x: box.x + Math.round((box.w - w) / 2), y: box.y + Math.round((box.h - h) / 2), w, h, src: `data:image/${im.alpha ? "png" : "jpeg"};base64,${buf.toString("base64")}` };
}

/** PNG d'une affiche : composée en W × H, rastérisée directement à ×scale. */
export async function renderModel(model: PosterModel, W: number, H: number, scale: number, origin: string): Promise<Buffer> {
  const ops = layoutPoster(model, W, H, await serverMeasure());
  const nodes: ReactElement[] = [];
  let pending: string[] = [];
  const flush = () => {
    if (!pending.length) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${pending.join("")}</svg>`;
    nodes.push(<img key={nodes.length} alt="" src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />);
    pending = [];
  };
  for (const [i, op] of ops.entries()) {
    if (op.t === "img") {
      flush();
      const p = await picture(op, origin, scale);
      nodes.push(<img key={nodes.length} alt="" src={p.src} width={p.w} height={p.h} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h }} />);
    } else if (op.t === "text") {
      flush();
      // Marge de sécurité : un écart de mesure ne doit jamais provoquer de retour à la ligne.
      const pad = op.size;
      const left = op.align === "center" ? op.x - pad : op.align === "right" ? op.x - 2 * pad : op.x;
      const [family, weight] = FAMILY[op.font];
      nodes.push(
        <div key={nodes.length} style={{ position: "absolute", display: "flex", left, top: op.y, width: op.w + 2 * pad, height: op.size, lineHeight: 1, whiteSpace: "nowrap", justifyContent: op.align === "center" ? "center" : op.align === "right" ? "flex-end" : "flex-start", fontFamily: family, fontWeight: weight as 400, fontSize: op.size, letterSpacing: op.spacing, color: op.color }}>{/* Espaces insécables : Satori écarte trop les mots quand il les place un à un. */ op.value.replaceAll(" ", "\u00a0")}</div>,
      );
    } else pending.push(shape(op, i));
  }
  flush();
  return renderPng(<div style={{ position: "relative", display: "flex", width: W, height: H }}>{nodes}</div>, W, H, scale);
}

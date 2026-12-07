// Les trois marques d'un membre pour les visuels générés (partage, carte, planche) :
// logo de l'œuvre d'origine, logo de l'anime du grade, emblème original du grade.
// L'emblème est converti en SVG autonome (couleurs écrites en dur : le moteur de rendu
// ne connaît pas les variables CSS).
import { Fragment, isValidElement, type ReactNode } from "react";
import type { Member } from "../../data/members";
import { RANK_GLYPHS } from "../../app/components/guilde/glyphs";
import { rankLogos, type Rank } from "../../app/config/ranks";
import { seriesOrigin } from "../series-logo";
import { portraitData } from "./member-art";

export type Mark = { src: string; w: number; h: number };
const INK = "#14121a";

const KEEP_CASE = new Set(["viewBox", "preserveAspectRatio", "gradientUnits", "gradientTransform", "patternUnits", "patternTransform", "baseFrequency", "numOctaves", "stdDeviation"]);
const attrName = (k: string) => (k === "className" ? "class" : KEEP_CASE.has(k) ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));

/** Sérialise un dessin SVG React (formes, fragments, tableaux, composants simples) en texte SVG. */
export function svgText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(svgText).join("");
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (!isValidElement(node)) return "";
  const { children, ...props } = node.props as Record<string, unknown> & { children?: ReactNode };
  if (node.type === Fragment) return svgText(children);
  if (typeof node.type === "function") return svgText((node.type as (p: unknown) => ReactNode)(node.props));
  const attrs = Object.entries(props)
    .filter(([, v]) => v != null && typeof v !== "object" && typeof v !== "function")
    .map(([k, v]) => ` ${attrName(k)}="${String(v).replace(/"/g, "&quot;")}"`).join("");
  return `<${String(node.type)}${attrs}>${svgText(children)}</${String(node.type)}>`;
}

/** Emblème du grade dans un médaillon à la couleur du grade (data URI SVG). */
export function emblemData(rank: string, accent: string): string | null {
  const g = RANK_GLYPHS[rank];
  if (!g) return null;
  const svg = (`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">`
    + `<circle cx="50" cy="50" r="49" fill="${INK}"/><circle cx="50" cy="50" r="44" fill="${accent}"/>`
    + `<g fill="${INK}">${svgText(g)}</g></svg>`).replaceAll("var(--sc-bg)", accent).replaceAll("currentColor", INK);
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

async function sized(src: string | null): Promise<Mark | null> {
  if (!src) return null;
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(Buffer.from(src.split(",")[1], "base64")).metadata();
    return meta.width && meta.height ? { src, w: meta.width, h: meta.height } : null;
  } catch {
    return null;
  }
}

/** Logo de l'œuvre d'origine et logo de l'anime du grade, avec leurs proportions. */
export async function memberMarks(m: Member, origin: string): Promise<{ origin: (Mark & { title: string }) | null; rankLogo: Mark | null }> {
  const o = seriesOrigin(m);
  const [oData, rData] = await Promise.all([
    o ? portraitData(o.src, origin, 640).then(sized) : Promise.resolve(null),
    portraitData(rankLogos[m.rank as Rank], origin, 256).then(sized),
  ]);
  return { origin: o && oData ? { ...oData, title: o.title } : null, rankLogo: rData };
}

/** Largeur d'une marque pour une hauteur donnée, plafonnée. */
export const markW = (mk: Mark, h: number, max: number) => Math.min(max, Math.round((h * mk.w) / mk.h));

// Rendu des compositions : mise à l'échelle exacte (×1 ou ×2), PNG, JPEG et PDF A4.
// Les compositions sont écrites à l'échelle 1 ; toutes les longueurs (styles, tailles
// d'image, traits, ombres) sont multipliées avant le rendu, ce qui donne un ×2 net.
import { ImageResponse } from "next/og";
import { cloneElement, isValidElement, Children, type ReactElement, type ReactNode } from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

type Font = { name: string; data: Buffer; weight: 400 | 500 | 600 | 700 | 900; style: "normal" | "italic" };
let fontsJob: Promise<Font[]> | null = null;
/** Polices de la DA (assets/fonts/export, générées par scripts/build-export-fonts.py). */
export function exportFonts(): Promise<Font[]> {
  const list: [string, string, Font["weight"], Font["style"]][] = [
    ["Anton", "Anton-Regular", 400, "normal"],
    ["Barlow Condensed", "BarlowCondensed-BlackItalic", 900, "italic"],
    ["Barlow Condensed", "BarlowCondensed-Black", 900, "normal"],
    ["Barlow Condensed", "BarlowCondensed-Bold", 700, "normal"],
    ["Barlow Condensed", "BarlowCondensed-SemiBold", 600, "normal"],
    ["Barlow", "Barlow-Medium", 500, "normal"],
    ["Barlow", "Barlow-SemiBold", 600, "normal"],
    ["Cinzel", "Cinzel-Bold", 700, "normal"],
    ["Cinzel", "Cinzel-Black", 900, "normal"],
    ["Fraunces", "Fraunces-Regular", 400, "normal"],
    ["Fraunces", "Fraunces-Italic", 400, "italic"],
    ["Fraunces", "Fraunces-SemiBold", 600, "normal"],
    ["Caveat", "Caveat-Bold", 700, "normal"],
  ];
  fontsJob ??= Promise.all(list.map(async ([name, file, weight, style]) => ({ name, weight, style, data: await readFile(join(process.cwd(), "assets/fonts/export", `${file}.ttf`)) })));
  fontsJob.catch(() => { fontsJob = null; });
  return fontsJob;
}

const LENGTH_KEYS = new Set(["width", "height", "minWidth", "minHeight", "maxWidth", "maxHeight", "left", "top", "right", "bottom", "fontSize", "padding", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "gap", "rowGap", "columnGap", "borderWidth", "borderTopWidth", "borderBottomWidth", "borderLeftWidth", "borderRightWidth", "borderRadius", "letterSpacing", "flexBasis"]);
const scalePx = (s: string, k: number) => s.replace(/(-?\d*\.?\d+)px/g, (_, n) => `${+(+n * k).toFixed(3)}px`);

function scaleStyle(st: Record<string, unknown>, k: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(st)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "number" && LENGTH_KEYS.has(key)) out[key] = v * k;
    else if (typeof v === "string") out[key] = scalePx(v, k);
    else out[key] = v;
  }
  return out;
}

/** Multiplie toutes les longueurs d'un arbre de composition. */
export function scaleTree(node: ReactNode, k: number): ReactNode {
  if (Array.isArray(node)) return node.map((n) => scaleTree(n, k));
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<Record<string, unknown> & { children?: ReactNode; style?: Record<string, unknown> }>;
  // Composants de mise en page (fonctions pures) : dépliés pour atteindre leurs styles.
  if (typeof el.type === "function") return scaleTree((el.type as (p: unknown) => ReactNode)(el.props), k);
  const p = el.props;
  const next: Record<string, unknown> = {};
  if (p.style) next.style = scaleStyle(p.style, k);
  if (typeof p.width === "number") next.width = p.width * k;
  if (typeof p.height === "number") next.height = p.height * k;
  const kids = p.children === undefined ? undefined : Children.map(p.children, (c) => scaleTree(c, k));
  return cloneElement(el, next, ...(kids ?? []));
}

/** Une page → PNG (largeur W×k). */
export async function renderPng(page: ReactElement, W: number, H: number, k: number): Promise<Buffer> {
  const fonts = await exportFonts();
  const res = new ImageResponse(scaleTree(page, k) as ReactElement, { width: Math.round(W * k), height: Math.round(H * k), fonts });
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error("rendu vide");
  return buf;
}

export const toJpeg = (png: Buffer) => sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();

/** PDF A4 minimal : une image JPEG pleine page par page (aucune dépendance). */
export async function toPdf(pngs: Buffer[], title: string): Promise<Buffer> {
  const A4W = 595.28, A4H = 841.89;
  const objs: Buffer[] = [];
  const add = (b: Buffer | string) => { objs.push(typeof b === "string" ? Buffer.from(b, "latin1") : b); return objs.length; };
  const catalog = add(""), pagesObj = add("");
  const kids: number[] = [];
  for (const png of pngs) {
    const { data, info } = await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
    const img = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`, "latin1"), data, Buffer.from("\nendstream", "latin1")]));
    const content = `q ${A4W} 0 0 ${A4H} 0 0 cm /Im0 Do Q`;
    const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${A4W} ${A4H}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  objs[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`, "latin1");
  objs[pagesObj - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`, "latin1");
  // Titre en UTF-16 (accents) : <FEFF...>.
  const hex = Buffer.from(`﻿${title}`, "utf16le").swap16().toString("hex").toUpperCase();
  const info = add(`<< /Title <${hex}> /Producer (Guilde Otaku) >>`);
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  const offsets: number[] = [];
  let pos = parts[0].length;
  objs.forEach((o, i) => {
    const head = Buffer.from(`${i + 1} 0 obj\n`, "latin1"), tail = Buffer.from("\nendobj\n", "latin1");
    offsets.push(pos);
    parts.push(head, o, tail);
    pos += head.length + o.length + tail.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF`;
  parts.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(parts);
}

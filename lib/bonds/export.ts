// Kizuna : encodage d'une carte rendue (JPEG, PNG, PDF) et en-têtes d'information. Module serveur.
import sharp from "sharp";
import { toPdf } from "../pdf";
import type { BondRenderInfo } from "../og/bond-card";
import type { BondType } from "./model";

export async function encodeBond(png: Buffer, type: BondType, title: string): Promise<{ body: Buffer; ctype: string }> {
  if (type === "pdf") return { body: await toPdf([png], `${title} · Guilde Otaku`), ctype: "application/pdf" };
  if (type === "png") return { body: png, ctype: "image/png" };
  const body = await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
  return { body, ctype: "image/jpeg" };
}

/** En-têtes lisibles par le studio : ce qui manque est dit (encodé, accents compris). */
export function infoHeaders(info: BondRenderInfo): Record<string, string> {
  const h: Record<string, string> = {
    "X-Bond-Identity": info.identity,
    "X-Bond-Composition": info.composition,
    "X-Bond-Format": info.format,
    "X-Export-Size": `${info.width}x${info.height}`,
  };
  if (info.missing.length) h["X-Bond-Missing"] = encodeURIComponent(info.missing.join("\n"));
  if (info.fontFallbacks.length) h["X-Card-Font-Fallback"] = info.fontFallbacks.join(",");
  if (info.lowRes.length) h["X-Source-Low-Res"] = encodeURIComponent(info.lowRes.join(","));
  return h;
}

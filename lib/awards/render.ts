// Rendu PNG des affiches des Awards avec les polices du site (assets/fonts).
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { flatten } from "../og/flatten";

type Font = { name: string; data: Buffer; weight: 500 | 700 | 900 | 400; style: "normal" };
let fontsJob: Promise<Font[]> | null = null;
function posterFonts(): Promise<Font[]> {
  const list: [string, string, Font["weight"]][] = [
    ["Barlow Condensed", "BarlowCondensed-Black", 900],
    ["Barlow Condensed", "BarlowCondensed-Bold", 700],
    ["Barlow", "Barlow-Medium", 500],
    ["Dela Gothic One", "DelaGothicOne-latin", 400],
  ];
  fontsJob ??= Promise.all(list.map(async ([name, file, weight]) => ({ name, weight, style: "normal" as const, data: await readFile(join(process.cwd(), "assets/fonts", `${file}.ttf`)) })));
  fontsJob.catch(() => { fontsJob = null; });
  return fontsJob;
}

/** Rendu PNG ; `scale` > 1 rastérise la même composition directement à la taille finale. */
export async function renderPng(page: ReactElement, W: number, H: number, scale = 1): Promise<Buffer> {
  const res = scale === 1
    ? new ImageResponse(flatten(page), { width: W, height: H, fonts: await posterFonts() })
    : await (await import("../og/member-art")).ogResponse(page, W, H, scale, await posterFonts());
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error("rendu vide");
  return buf;
}

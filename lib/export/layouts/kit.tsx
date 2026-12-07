/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Pièces communes des compositions d'export (positionnement absolu, logos, lames, jauges).
import type { CSSProperties, ReactNode } from "react";
import type { ExportBundle } from "../bundle";
import type { Img } from "../assets";
import { INK, PAPER } from "../visuals";

export type Box = { x: number; y: number; w: number; h: number };
export interface Page { node: ReactNode }

export const F = {
  impact: "Anton",
  ui: "Barlow Condensed",
  body: "Barlow",
  serif: "Fraunces",
  roman: "Cinzel",
  hand: "Caveat",
} as const;

/** Fichiers de police correspondants (mesure exacte du texte). */
export const FILE = {
  impact: "Anton-Regular",
  uiBlackItalic: "BarlowCondensed-BlackItalic",
  uiBlack: "BarlowCondensed-Black",
  uiBold: "BarlowCondensed-Bold",
  body: "Barlow-Medium",
  serif: "Fraunces-Regular",
  serifItalic: "Fraunces-Italic",
  roman: "Cinzel-Bold",
  hand: "Caveat-Bold",
} as const;

export function Abs({ x, y, w, h, style, children }: { x: number; y: number; w?: number; h?: number; style?: CSSProperties; children?: ReactNode }) {
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", ...style }}>{children}</div>;
}

export function Pic({ img, x, y, w, h, style }: { img: Img | string; x: number; y: number; w: number; h: number; style?: CSSProperties }) {
  const src = typeof img === "string" ? img : img.src;
  return <img src={src} width={w} height={h} style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }} />;
}

/** Taille d'un logo dans une boîte maxW × maxH sans déformation. */
export function fitLogo(img: { w: number; h: number }, maxW: number, maxH: number) {
  const r = img.w / img.h;
  return r > maxW / maxH ? { w: maxW, h: Math.round(maxW / r) } : { w: Math.round(maxH * r), h: maxH };
}

export function Logo({ img, x, y, maxW, maxH, align = "left", style }: { img: Img; x: number; y: number; maxW: number; maxH: number; align?: "left" | "center" | "right"; style?: CSSProperties }) {
  const s = fitLogo(img, maxW, maxH);
  const dx = align === "center" ? (maxW - s.w) / 2 : align === "right" ? maxW - s.w : 0;
  return <img src={img.src} width={s.w} height={s.h} style={{ position: "absolute", left: x + dx, top: y + (maxH - s.h) / 2, width: s.w, height: s.h, ...style }} />;
}

/** Lame : étiquette inclinée à fond plein (signature de la DA). */
export function Lame({ children, bg = INK, color = PAPER, size = 22, style, shadow }: { children: ReactNode; bg?: string; color?: string; size?: number; style?: CSSProperties; shadow?: string }) {
  return (
    <div style={{ display: "flex", position: "relative", ...style }}>
      {shadow && <div style={{ position: "absolute", left: 5, top: 5, right: -5, bottom: -5, background: shadow, transform: "skewX(-14deg)" }} />}
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, background: bg, transform: "skewX(-14deg)" }} />
      <div style={{ display: "flex", position: "relative", padding: `${size * 0.22}px ${size * 0.62}px ${size * 0.18}px`, fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: size, lineHeight: 1, letterSpacing: size * 0.04, color, textTransform: "uppercase" }}>{children}</div>
    </div>
  );
}

/** Texte lisible sur une couleur d'accent. */
export function onAccent(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 150 ? INK : "#ffffff";
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Nom affiché : « Godwin (Balara) » → nom principal et surnom. */
export function splitName(name: string): { main: string; sub: string | null } {
  const mm = name.match(/^(.*?)\s*\((.+)\)\s*$/);
  if (mm) return { main: mm[1].trim(), sub: mm[2].trim() };
  const q = name.match(/^(.*?)\s*["“«]\s*(.+?)\s*["”»]\s*$/);
  if (q) return { main: q[1].trim(), sub: q[2].trim() };
  return { main: name.trim(), sub: null };
}

export function awardLine(a: { title: string; year?: number }) {
  return a.year && !a.title.includes(String(a.year)) ? `${a.title} ${a.year}` : a.title;
}

/** Signature de bas de page commune à tous les exports. */
export function signature(b: ExportBundle) {
  return `Guilde Otaku · Fiche de mage N°${b.no}`;
}

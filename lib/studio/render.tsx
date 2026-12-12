// Rendu serveur des diapositives du Creative Studio (next/og, polices du site). L'aperçu du
// studio et le fichier téléchargé sortent de ce même rendu : ce qu'on voit est ce qu'on obtient.
// Satori : mise en page flexbox seulement (ni grille, ni filtre) ; textures en SVG embarqué.
/* eslint-disable @next/next/no-img-element -- Satori (next/og) n'accepte que <img>. */
import type { CSSProperties, ReactElement } from "react";
import sharp from "sharp";
import { renderPng } from "../awards/render";
import { cover, decoded, parseFocus, ExportAssetError } from "../awards/assets";
import { sealColors, sealSvg } from "../awards/seal";
import { contrast, inkOn, mix, readable } from "../member-theme";
import { pixelSize, STUDIO_FORMATS, TEMPLATE_BY_ID, type SlideSpec, type StudioFormat } from "./spec";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

export interface StudioCast {
  id: number; name: string; first: string; rank: string;
  anime: string | null; real: string | null; animePos: string; realPos: string;
  /** Couleur du grade. */
  rankAccent: string;
  /** Thème personnel résolu (manuel, palette du portrait ou grade). */
  theme: { primary: string; secondary: string; accent: string };
}

const INK = "#0b0a0d", IVORY = "#f3eee2", PAPER = "#f3eee2", PAPER_INK = "#121016", GOLD = "#c9a84c";
/** Couleur des traits graphiques : la couleur principale, ou l'encre du texte sur fond couleur. */
const slashCol = (ctx: { s: SlideSpec; c: { primary: string; text: string } }) => (ctx.s.background === "couleur" ? ctx.c.text : ctx.c.primary);
const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

interface Colors { bg: string; text: string; dim: string; primary: string; onPrimary: string; accent: string; primaryText: string; accentText: string; panel: string }

/** Couleurs de l'affiche, contrastes calculés (texte 4,5:1, grands titres 3:1). */
export function slideColors(s: SlideSpec, lead: StudioCast | undefined): Colors {
  const gold = s.palette === "or";
  let primary = "#d7332b", accent = GOLD;
  if (s.palette === "membre" && lead) { primary = lead.theme.primary; accent = lead.theme.accent; }
  else if (s.palette === "grade" && lead) { primary = lead.rankAccent; accent = mix(lead.rankAccent, "#ffffff", 0.4); }
  else if (gold) { primary = GOLD; accent = "#f1d27a"; }
  else if (s.palette === "encre") { primary = IVORY; accent = "#d7332b"; }
  else if (s.palette === "perso") { primary = s.primary; accent = s.accent; }
  const bg = s.background === "papier" ? PAPER : s.background === "couleur" ? primary : INK;
  const text = s.background === "papier" ? PAPER_INK : s.background === "couleur" ? inkOn(primary) : IVORY;
  // En fond couleur, l'accent devient l'encre de texte : on garde celle qui contraste.
  const accentText = s.background === "couleur" ? (contrast(accent, bg) >= 3 ? accent : text) : readable(accent, bg, 3);
  const primaryText = s.background === "couleur" ? text : readable(primary, bg, 3);
  const dim = s.background === "papier" ? "#4a4452" : s.background === "couleur" ? text : "#c9c1b2";
  const panel = s.background === "papier" ? "#ffffff" : s.background === "couleur" ? mix(primary, INK, 0.3) : "#17151c";
  return { bg, text, dim, primary, onPrimary: inkOn(primary), accent, primaryText, accentText, panel };
}

// ── Textures (SVG originaux) ─────────────────────────────────────────────────
function textureSvg(kind: SlideSpec["texture"], W: number, H: number, color: string, cx: number, cy: number): string | null {
  if (kind === "trame") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><pattern id="d" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.2" fill="${color}"/></pattern></defs><rect width="100%" height="100%" fill="url(#d)"/></svg>`;
  }
  if (kind === "rayons") {
    const R = Math.hypot(W, H);
    let p = "";
    for (let i = 0; i < 36; i += 2) {
      const a1 = (i * 10 * Math.PI) / 180, a2 = ((i + 1) * 10 * Math.PI) / 180;
      p += `<polygon points="${cx},${cy} ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} ${cx + R * Math.cos(a2)},${cy + R * Math.sin(a2)}" fill="${color}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${p}</svg>`;
  }
  if (kind === "vitesse") {
    let p = "";
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 60; i++) {
      const y = rnd() * H, len = W * (0.25 + rnd() * 0.6), x = rnd() * (W - len * 0.5), h = 1 + rnd() * 4;
      p += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${len.toFixed(0)}" height="${h.toFixed(1)}" fill="${color}"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${p}</svg>`;
  }
  return null;
}

// ── Texte ajusté ─────────────────────────────────────────────────────────────
/** Taille de titre qui tient dans la boîte : mot le plus long sur une ligne, lignes estimées. */
export function fitSize(text: string, width: number, height: number, max: number, min: number, charW: number, lineH = 1): number {
  const t = text.trim();
  if (!t) return min;
  const longest = Math.max(...t.split(/\s+/).map((w) => w.length));
  for (let size = max; size > min; size -= 2) {
    if (longest * size * charW > width) continue;
    const lines = Math.ceil((t.length * size * charW) / width);
    if (lines * size * lineH <= height) return size;
  }
  return min;
}

interface Ctx {
  s: SlideSpec; W: number; H: number; k: number; u: (n: number) => number; c: Colors;
  cast: StudioCast[]; origin: string; wide: boolean; tall: boolean;
}

/** Portrait recadré (point focal de la fiche, ou recadrage propre à l'affiche). */
async function portrait(ctx: Ctx, m: StudioCast, w: number, h: number): Promise<string | null> {
  const src = ctx.s.face === "real" ? m.real ?? m.anime : m.anime ?? m.real;
  if (!src) return null;
  const real = src === m.real;
  const own = ctx.s.framing[String(m.id)];
  const f = own ? { x: own.x, y: own.y, z: own.z } : parseFocus(real ? m.realPos : m.animePos);
  const im = await decoded(src, ctx.origin, m.name);
  return (await cover(im, Math.round(w), Math.round(h), f, 1)).src;
}

async function workImage(ctx: Ctx, w: number, h: number): Promise<string | null> {
  if (!ctx.s.imageUrl) return null;
  const im = await decoded(ctx.s.imageUrl, ctx.origin, "Image de l'affiche");
  return (await cover(im, Math.round(w), Math.round(h), { x: 50, y: 30 }, 1)).src;
}

// ── Éléments communs ─────────────────────────────────────────────────────────
function Seal({ size, ctx }: { size: number; ctx: Ctx }) {
  const gold = ctx.s.palette === "or" || !!TEMPLATE_BY_ID.get(ctx.s.template)?.gold;
  const src = svgUri(sealSvg(sealColors(gold ? "#b0301f" : ctx.c.primary === IVORY ? "#d7332b" : ctx.c.primary, gold ? "gold" : "ivory"), true));
  const k = size / 208;
  return (
    <div style={{ position: "relative", width: size, height: size, display: "flex" }}>
      <img src={src} width={size} height={size} alt="" />
      <div style={{ position: "absolute", left: 63 * k, top: 63 * k, width: 74 * k, height: 74 * k, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Dela Gothic One", fontSize: Math.round(34 * k), color: "#fff" }}>GO</div>
    </div>
  );
}

/** Bandeau incliné du surtitre (couleur principale, encre calculée). */
function Kicker({ ctx, text, size = 30 }: { ctx: Ctx; text: string; size?: number }) {
  if (!text.trim()) return null;
  const { u, c } = ctx;
  const bg = ctx.s.background === "couleur" ? c.text : c.primary;
  const fg = ctx.s.background === "couleur" ? c.bg : c.onPrimary;
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", transform: "skewX(-12deg)", background: bg, padding: `${u(8)}px ${u(20)}px`, boxShadow: `${u(6)}px ${u(6)}px 0 ${INK}` }}>
      <span style={{ display: "flex", transform: "skewX(12deg)", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: u(size), letterSpacing: u(3), textTransform: "uppercase", color: fg }}>{text}</span>
    </div>
  );
}

function Headline({ ctx, text, width, height, max, min = 40, align = "left" }: { ctx: Ctx; text: string; width: number; height: number; max: number; min?: number; align?: "left" | "center" }) {
  if (!text.trim()) return null;
  const grav = ctx.s.typo === "gravure";
  const size = fitSize(grav ? text : text.toUpperCase(), width, height, max, min, grav ? 0.86 : 0.5, grav ? 1.02 : 0.95);
  const style: CSSProperties = grav
    ? { fontFamily: "Dela Gothic One", fontSize: size, lineHeight: 1.02, letterSpacing: -size * 0.02 }
    : { fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: size, lineHeight: 0.95, textTransform: "uppercase" };
  return (
    <div style={{ display: "flex", width, color: ctx.c.text, textAlign: align, justifyContent: align === "center" ? "center" : "flex-start", textShadow: ctx.s.background === "encre" ? `${ctx.u(5)}px ${ctx.u(5)}px 0 ${ctx.c.primary === IVORY ? "#d7332b" : mix(ctx.c.primary, INK, 0.35)}` : "none", ...style }}>{text}</div>
  );
}

function Sub({ ctx, text, width, size = 34 }: { ctx: Ctx; text: string; width: number; size?: number }) {
  if (!text.trim()) return null;
  return <div style={{ display: "flex", width, fontFamily: "Barlow", fontWeight: 500, fontSize: ctx.u(size), lineHeight: 1.3, color: ctx.c.dim }}>{text}</div>;
}

function Footer({ ctx }: { ctx: Ctx }) {
  const { s, u, c } = ctx;
  if (!s.showBrand && !s.footer && !s.year) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", width: "100%", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: u(26), letterSpacing: u(4), textTransform: "uppercase", color: c.dim }}>
      <span style={{ display: "flex" }}>{s.showBrand ? "Guilde Otaku" : ""}</span>
      <span style={{ display: "flex", gap: u(18) }}>
        {s.footer ? <span>{s.footer}</span> : null}
        {s.year ? <span style={{ fontFamily: "Dela Gothic One", fontWeight: 400, color: c.accentText, letterSpacing: u(2) }}>{s.year}</span> : null}
      </span>
    </div>
  );
}

function Texture({ ctx, cx, cy, opacity }: { ctx: Ctx; cx: number; cy: number; opacity: number }) {
  const col = ctx.s.background === "papier" ? "#121016" : ctx.s.background === "couleur" ? mix(ctx.c.bg, "#000000", 0.5) : ctx.c.primary === IVORY ? "#ffffff" : ctx.c.primary;
  const svg = textureSvg(ctx.s.texture, ctx.W, ctx.H, col, cx, cy);
  if (!svg) return null;
  return <img src={svgUri(svg)} width={ctx.W} height={ctx.H} style={{ position: "absolute", left: 0, top: 0, opacity }} alt="" />;
}

function NameTag({ ctx, name }: { ctx: Ctx; name: string }) {
  const { u } = ctx;
  return (
    <div style={{ position: "absolute", left: u(12), bottom: u(12), display: "flex", background: IVORY, color: PAPER_INK, border: `${u(3)}px solid ${INK}`, padding: `${u(4)}px ${u(12)}px`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: u(28), textTransform: "uppercase", boxShadow: `${u(4)}px ${u(4)}px 0 ${INK}` }}>{name}</div>
  );
}

// ── Compositions ─────────────────────────────────────────────────────────────
/** Vedette : un portrait géant qui déborde du cadre, le nom en très grand par-dessus. */
async function vedette(ctx: Ctx): Promise<ReactElement> {
  const { s, W, H, u, c, wide } = ctx;
  const m = ctx.cast[0];
  const name = s.headline || m?.name || "";
  const pw = wide ? Math.round(W * 0.5) : Math.round(W * 0.78);
  const ph = wide ? H : Math.round(H * (ctx.tall ? 0.62 : 0.66));
  const src = m ? await portrait(ctx, m, pw + u(80), ph) : await workImage(ctx, pw + u(80), ph);
  const textW = wide ? W - pw - u(180) : W - u(120);
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: c.bg, overflow: "hidden" }}>
      <Texture ctx={ctx} cx={wide ? pw / 2 : W - pw / 2} cy={ph * 0.35} opacity={s.texture === "rayons" ? 0.16 : 0.22} />
      {/* Deux traits de couleur en biais le long du bord coupé du portrait. */}
      <div style={{ position: "absolute", top: -u(40), ...(wide ? { left: pw - u(10) } : { right: pw - u(30) }), width: u(46), height: ph + u(80), background: slashCol(ctx), transform: "skewX(-10deg)", boxShadow: `${u(8)}px 0 0 ${INK}` }} />
      <div style={{ position: "absolute", top: -u(40), ...(wide ? { left: pw + u(54) } : { right: pw + u(34) }), width: u(12), height: ph + u(80), background: slashCol(ctx), transform: "skewX(-10deg)" }} />
      {/* Portrait dans une case au bord coupé en biais (image contre-inclinée). */}
      <div style={{ position: "absolute", top: 0, ...(wide ? { left: -u(80) } : { right: -u(80) }), width: pw + u(80), height: ph, display: "flex", overflow: "hidden", transform: "skewX(-10deg)", transformOrigin: wide ? "left top" : "left bottom", borderBottom: `${u(6)}px solid ${INK}` }}>
        {src ? <img src={src} width={pw + u(80)} height={ph} style={{ width: pw + u(80), height: ph, objectFit: "cover", transform: "skewX(10deg)" }} alt="" /> : null}
      </div>
      {s.showSeal ? <div style={{ position: "absolute", top: u(60), ...(wide ? { right: u(60) } : { left: u(60) }), display: "flex" }}><Seal size={u(150)} ctx={ctx} /></div> : null}
      <div style={{ position: "absolute", left: wide ? pw + u(120) : u(60), right: u(60), bottom: u(60), ...(wide ? { top: u(60) } : {}), display: "flex", flexDirection: "column", justifyContent: wide ? "center" : "flex-end", gap: u(18) }}>
        <Kicker ctx={ctx} text={s.kicker} />
        <Headline ctx={ctx} text={name} width={textW} height={wide ? u(420) : Math.round(H * 0.22)} max={u(wide ? 150 : 170)} min={u(48)} />
        <Sub ctx={ctx} text={s.sub} width={textW} />
        <div style={{ display: "flex", marginTop: u(14) }}><Footer ctx={ctx} /></div>
      </div>
    </div>
  );
}

/** Couverture : portrait (ou image) plein cadre, panneau plein en bas pour le texte. */
async function affiche(ctx: Ctx): Promise<ReactElement> {
  const { s, W, H, u, c } = ctx;
  const m = ctx.cast[0];
  const panelH = Math.round(H * (ctx.wide ? 0.42 : 0.34));
  const src = m ? await portrait(ctx, m, W, H - panelH + u(80)) : await workImage(ctx, W, H - panelH + u(80));
  const name = s.headline || m?.name || "";
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: c.bg, overflow: "hidden" }}>
      {src ? <img src={src} width={W} height={H - panelH + u(80)} style={{ position: "absolute", left: 0, top: 0, width: W, height: H - panelH + u(80), objectFit: "cover" }} alt="" />
        : <Texture ctx={{ ...ctx, s: { ...s, texture: "rayons" } }} cx={W / 2} cy={H * 0.35} opacity={0.2} />}
      {/* Panneau plein, bord supérieur en biais (une case de manga). */}
      <div style={{ position: "absolute", left: -u(40), right: -u(40), bottom: -u(10), height: panelH + u(10), background: c.bg, transform: "skewY(-4deg)", transformOrigin: "left bottom", borderTop: `${u(10)}px solid ${s.background === "couleur" ? c.text : c.primary}` }} />
      {s.showSeal ? <div style={{ position: "absolute", top: u(60), right: u(60), display: "flex" }}><Seal size={u(140)} ctx={ctx} /></div> : null}
      <div style={{ position: "absolute", left: u(60), right: u(60), bottom: u(60), display: "flex", flexDirection: "column", gap: u(16) }}>
        <Kicker ctx={ctx} text={s.kicker} />
        <Headline ctx={ctx} text={name} width={W - u(120)} height={Math.round(panelH * 0.42)} max={u(150)} min={u(44)} />
        <Sub ctx={ctx} text={s.sub} width={W - u(120)} size={30} />
        <div style={{ display: "flex", marginTop: u(8) }}><Footer ctx={ctx} /></div>
      </div>
    </div>
  );
}

/** Face-à-face : deux portraits coupés en biais, le titre en bas. Au-delà de deux : galerie. */
async function duel(ctx: Ctx): Promise<ReactElement> {
  if (ctx.cast.length !== 2) return galerie(ctx);
  const { s, W, H, u, c, wide } = ctx;
  const textH = Math.round(H * (wide ? 0.36 : 0.3));
  const ph = H - textH;
  const half = Math.round(W / 2) + u(70);
  const [a, b] = await Promise.all(ctx.cast.map((m) => portrait(ctx, m, half, ph)));
  const slash = s.background === "couleur" ? c.text : c.primary;
  const title = s.headline || ctx.cast.map((m) => m.first).join(" et ");
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: c.bg, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -u(70), top: 0, width: half, height: ph, display: "flex", overflow: "hidden", transform: "skewX(-8deg)", transformOrigin: "left bottom" }}>
        {a ? <img src={a} width={half} height={ph} style={{ width: half, height: ph, objectFit: "cover", transform: "skewX(8deg)" }} alt="" /> : null}
      </div>
      <div style={{ position: "absolute", right: -u(70), top: 0, width: half, height: ph, display: "flex", overflow: "hidden", transform: "skewX(-8deg)", transformOrigin: "right top" }}>
        {b ? <img src={b} width={half} height={ph} style={{ width: half, height: ph, objectFit: "cover", transform: "skewX(8deg)" }} alt="" /> : null}
      </div>
      {/* Trait de coupe. */}
      <div style={{ position: "absolute", left: W / 2 - u(9), top: -u(40), width: u(18), height: ph + u(80), background: slash, transform: "skewX(-8deg)", boxShadow: `${u(6)}px 0 0 ${INK}` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: ph - u(4), height: u(10), background: slash, display: "flex" }} />
      <NameTagAt ctx={ctx} name={ctx.cast[0].first} left={u(60)} top={ph - u(90)} />
      <NameTagAt ctx={ctx} name={ctx.cast[1].first} right={u(60)} top={ph - u(90)} />
      {s.showSeal ? <div style={{ position: "absolute", left: W / 2 - u(70), top: u(50), display: "flex" }}><Seal size={u(140)} ctx={ctx} /></div> : null}
      <div style={{ position: "absolute", left: u(60), right: u(60), bottom: u(60), top: ph + u(40), display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: u(14) }}>
        <Kicker ctx={ctx} text={s.kicker} size={28} />
        <Headline ctx={ctx} text={title} width={W - u(120)} height={Math.round(textH * 0.4)} max={u(120)} min={u(40)} />
        <Sub ctx={ctx} text={s.sub} width={W - u(120)} size={28} />
        <Footer ctx={ctx} />
      </div>
    </div>
  );
}

function NameTagAt({ ctx, name, left, right, top }: { ctx: Ctx; name: string; left?: number; right?: number; top: number }) {
  const { u } = ctx;
  return (
    <div style={{ position: "absolute", top, ...(left !== undefined ? { left } : {}), ...(right !== undefined ? { right } : {}), display: "flex", background: IVORY, color: PAPER_INK, border: `${u(3)}px solid ${INK}`, padding: `${u(6)}px ${u(16)}px`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: u(34), textTransform: "uppercase", boxShadow: `${u(5)}px ${u(5)}px 0 ${INK}` }}>{name}</div>
  );
}

/** Rangées de cases pour n portraits (au plus 4 par rangée). */
export function panelRows(n: number, wide: boolean): number[] {
  if (n <= 0) return [];
  const per = wide ? (n <= 4 ? n : Math.ceil(n / 2)) : n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const rows: number[] = [];
  for (let left = n; left > 0; left -= per) rows.push(Math.min(per, left));
  return rows;
}

/** Galerie : cases de manga avec gouttières d'encre, chaque membre étiqueté. */
async function galerie(ctx: Ctx): Promise<ReactElement> {
  const { s, W, H, u, c, wide } = ctx;
  const head = Math.round(H * (wide ? 0.3 : 0.26));
  const foot = u(110);
  const areaH = H - head - foot - u(60);
  const areaW = W - u(120);
  const rows = panelRows(ctx.cast.length, wide);
  const gap = u(14);
  const rowH = rows.length ? Math.floor((areaH - gap * (rows.length - 1)) / rows.length) : 0;
  let idx = 0;
  const built: { src: string | null; w: number; m: StudioCast }[][] = [];
  for (const n of rows) {
    const w = Math.floor((areaW - gap * (n - 1)) / n);
    const row = [];
    for (let i = 0; i < n; i++, idx++) { const m = ctx.cast[idx]; row.push({ src: await portrait(ctx, m, w, rowH), w, m }); }
    built.push(row);
  }
  const title = s.headline;
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", position: "relative", background: c.bg, padding: u(60), overflow: "hidden" }}>
      <Texture ctx={ctx} cx={W / 2} cy={head / 2} opacity={0.14} />
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: head - u(40), gap: u(24) }}>
        <div style={{ display: "flex", flexDirection: "column", gap: u(14), flex: 1 }}>
          <Kicker ctx={ctx} text={s.kicker} size={28} />
          <Headline ctx={ctx} text={title} width={W - u(120) - (s.showSeal ? u(170) : 0)} height={head - u(130)} max={u(110)} min={u(40)} />
        </div>
        {s.showSeal ? <Seal size={u(150)} ctx={ctx} /> : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap, marginTop: u(28), height: areaH }}>
        {built.length ? built.map((row, r) => (
          <div key={r} style={{ display: "flex", gap, height: rowH }}>
            {row.map(({ src, w, m }) => (
              <div key={m.id} style={{ display: "flex", position: "relative", width: w, height: rowH, background: c.panel, border: `${u(4)}px solid ${s.background === "papier" ? INK : IVORY}` }}>
                {src ? <img src={src} width={w - u(8)} height={rowH - u(8)} style={{ width: w - u(8), height: rowH - u(8), objectFit: "cover" }} alt="" /> : null}
                <NameTag ctx={ctx} name={m.first} />
              </div>
            ))}
          </div>
        )) : <Sub ctx={ctx} text={s.sub} width={areaW} size={40} />}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: u(10), marginTop: "auto" }}>
        {built.length && s.sub ? <Sub ctx={ctx} text={s.sub} width={areaW} size={28} /> : null}
        <Footer ctx={ctx} />
      </div>
    </div>
  );
}

/** Titrage : le texte est l'image, sceau et texture en contrepoint. */
async function titre(ctx: Ctx): Promise<ReactElement> {
  const { s, W, H, u, c, wide } = ctx;
  const faces = ctx.cast.slice(0, 4);
  const fs = u(wide ? 150 : 170);
  const imgs = await Promise.all(faces.map((m) => portrait(ctx, m, fs, fs)));
  const textW = wide ? Math.round(W * 0.6) : W - u(120);
  const sealSize = u(wide ? 380 : 340);
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: c.bg, overflow: "hidden" }}>
      <Texture ctx={ctx} cx={wide ? W * 0.8 : W * 0.72} cy={wide ? H * 0.45 : H * 0.28} opacity={s.texture === "rayons" ? 0.18 : 0.2} />
      {s.showSeal ? <div style={{ position: "absolute", ...(wide ? { right: u(120), top: H / 2 - sealSize / 2 } : { right: -u(50), top: u(110) }), display: "flex" }}><Seal size={sealSize} ctx={ctx} /></div> : null}
      <div style={{ position: "absolute", left: u(60), right: u(60), top: u(60), bottom: u(60), display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: u(22) }}>
        <Kicker ctx={ctx} text={s.kicker} size={32} />
        <Headline ctx={ctx} text={s.headline || TEMPLATE_BY_ID.get(s.template)?.label || ""} width={textW} height={Math.round(H * (wide ? 0.45 : 0.4))} max={u(wide ? 200 : 250)} min={u(52)} />
        <Sub ctx={ctx} text={s.sub} width={textW} size={36} />
        {imgs.some(Boolean) ? (
          <div style={{ display: "flex", gap: u(14), marginTop: u(10) }}>
            {imgs.map((src, i) => src ? <img key={i} src={src} width={fs} height={fs} style={{ width: fs, height: fs, objectFit: "cover", border: `${u(4)}px solid ${s.background === "papier" ? INK : IVORY}`, boxShadow: `${u(6)}px ${u(6)}px 0 ${s.background === "couleur" ? INK : c.primary}` }} alt="" /> : null)}
          </div>
        ) : null}
        <div style={{ display: "flex", marginTop: u(16) }}><Footer ctx={ctx} /></div>
      </div>
    </div>
  );
}

/** Liste : palmarès ou programme, une ligne par entrée, visages des lauréats publics. */
async function liste(ctx: Ctx, byId: Map<number, StudioCast>): Promise<ReactElement> {
  const { s, W, H, u, c, wide } = ctx;
  const head = u(wide ? 220 : 260);
  const cols = wide && s.rows.length > 5 ? 2 : 1;
  const per = Math.ceil(s.rows.length / cols);
  const areaH = H - head - u(60) * 2 - u(70);
  const rowH = Math.min(u(ctx.tall ? 210 : 150), Math.floor((areaH - u(10) * (per - 1)) / Math.max(1, per)));
  const colW = Math.floor((W - u(120) - (cols - 1) * u(24)) / cols);
  const av = rowH - u(20);
  const faces = new Map<number, string>();
  for (const id of new Set(s.rows.flatMap((r) => r.memberIds ?? []))) {
    const m = byId.get(id);
    if (!m) continue;
    const src = await portrait(ctx, m, av, av);
    if (src) faces.set(id, src);
  }
  const edge = s.background === "couleur" ? c.text : c.primary;
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", position: "relative", background: c.bg, padding: u(60), overflow: "hidden" }}>
      <Texture ctx={ctx} cx={W * 0.85} cy={head * 0.5} opacity={0.14} />
      <div style={{ display: "flex", alignItems: "center", gap: u(28), height: head - u(30) }}>
        {s.showSeal ? <Seal size={u(150)} ctx={ctx} /> : null}
        <div style={{ display: "flex", flexDirection: "column", gap: u(12), flex: 1 }}>
          <Kicker ctx={ctx} text={s.kicker} size={26} />
          <Headline ctx={ctx} text={s.headline} width={W - u(120) - (s.showSeal ? u(180) : 0)} height={head - u(110)} max={u(90)} min={u(36)} />
        </div>
      </div>
      <div style={{ display: "flex", gap: u(24), marginTop: u(20), flex: 1 }}>
        {Array.from({ length: cols }, (_, ci) => (
          <div key={ci} style={{ display: "flex", flexDirection: "column", width: colW, gap: u(10) }}>
            {s.rows.slice(ci * per, ci * per + per).map((r, i) => {
              const ids = (r.memberIds ?? []).filter((id) => faces.has(id)).slice(0, 2);
              const vSize = Math.max(u(24), Math.min(Math.floor(rowH / 2.5), Math.floor(((colW - ids.length * av) * 1.8) / Math.max(10, r.value.length))));
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: u(16), height: rowH, padding: `0 ${u(16)}px`, background: c.panel, borderLeft: `${u(10)}px solid ${r.gold ? GOLD : edge}` }}>
                  {ids.length ? <div style={{ display: "flex" }}>{ids.map((id, j) => <img key={id} src={faces.get(id)} width={av} height={av} style={{ width: av, height: av, marginLeft: j ? -u(22) : 0, objectFit: "cover", border: `${u(3)}px solid ${INK}` }} alt="" />)}</div> : null}
                  <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                    <span style={{ fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: u(22), letterSpacing: u(3), textTransform: "uppercase", color: r.gold ? readable(GOLD, c.panel) : c.accentText === c.text ? c.dim : readable(c.accent, c.panel, 4.5) }}>{r.label}</span>
                    <span style={{ fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: vSize, lineHeight: 1, textTransform: "uppercase", color: s.background === "papier" ? PAPER_INK : IVORY, marginTop: u(4) }}>{r.value}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", marginTop: u(24) }}><Footer ctx={ctx} /></div>
    </div>
  );
}

/** Rendu PNG d'une diapositive au format demandé. */
export async function renderSlide(s: SlideSpec, format: StudioFormat, cast: StudioCast[], origin: string): Promise<Buffer> {
  const d = STUDIO_FORMATS[format];
  const [W, H] = pixelSize(format);
  const k = d.k;
  const byId = new Map(cast.map((m) => [m.id, m]));
  const members = s.memberIds.map((id) => byId.get(id)).filter((m): m is StudioCast => !!m);
  const ctx: Ctx = { s, W, H, k, u: (n) => Math.round(n * k), c: slideColors(s, members[0]), cast: members, origin, wide: d.w > d.h, tall: d.h / d.w > 1.6 };
  // Panneau de liste : fond légèrement distinct du fond de page en mode papier.
  if (s.background === "papier") ctx.c.panel = "#ffffff";
  const page = s.composition === "vedette" ? await vedette(ctx)
    : s.composition === "affiche" ? await affiche(ctx)
    : s.composition === "duel" ? await duel(ctx)
    : s.composition === "galerie" ? await galerie(ctx)
    : s.composition === "liste" ? await liste(ctx, byId)
    : await titre(ctx);
  return renderPng(page, W, H);
}

export async function toJpeg(png: Buffer): Promise<Buffer> {
  return sharp(png).flatten({ background: "#0b0a0d" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
}

export { ExportAssetError };

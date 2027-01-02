// Styles de couple, illustration commune et liserés par type de relation.
// Chaque style a sa propre géométrie et son décor. Les portraits « Anime et réel » donnent quatre
// images (un médaillon par personne). Aucun texte inventé : noms, titre et réglages de l'admin seuls.
import type { CSSProperties, ReactNode } from "react";
import type { BondComposition, BondIdentity } from "../bonds/model";
import type { CardFont } from "../card/design";
import type { Person } from "./bond-card";
import { hexA, INK, PAPER } from "./member-art";
import { svg } from "./collector-card";

export const COUPLE_FONTS: Partial<Record<BondComposition, [CardFont, CardFont]>> = {
  "love-eternal": ["playfair", "cormorant"],
  "love-story": ["caveat", "caveat"],
  "love-thread": ["cormorant", "cormorant"],
  "love-cinema": ["bebas", "bebas"],
  "love-manga": ["bangers", "bangers"],
  "love-worlds": ["dela", "barlow"],
  "love-royal": ["cinzel", "cinzel"],
  "love-everyday": ["kaushan", "caveat"],
};

type Align = "left" | "center" | "right";

export interface CoupleCtx {
  W: number; H: number; u: number; M: number; landscape: boolean; c1: string; c2: string;
  list: Person[];
  showNames: boolean;
  /** Hauteur nécessaire au pied de carte, selon le texte réellement affiché. */
  metaH: number;
  abs: (x: number, y: number, w: number, h: number, style?: CSSProperties, children?: ReactNode, key?: string | number) => ReactNode;
  img: (src: string | null, x?: number, y?: number, w?: number, h?: number, style?: CSSProperties) => ReactNode;
  Portrait: (p: { p: Person; w: number; h: number; shape?: number[][] }) => ReactNode;
  Inset: (p: { p: Person; w: number; x: number; y: number; rot?: number }) => ReactNode;
  NameTag: (p: { p: Person; width: number; align?: Align; color?: string; max?: number; lines?: number }) => ReactNode;
  Title: (p: { width: number; align?: Align; color?: string; max?: number; lines?: number; kind?: boolean }) => ReactNode;
  Meta: (p: { width: number; align?: "left" | "center"; color?: string }) => ReactNode;
}

const GOLD_SOFT = "#e3c478";

const circlePoints = (size: number) => Array.from({ length: 48 }, (_, i) => { const t = (Math.PI * i) / 24; return [size / 2 + (size / 2) * Math.cos(t), size / 2 + (size / 2) * Math.sin(t)]; });

const heart = (cx: number, cy: number, s: number, attrs: string) =>
  `<path d="M${cx} ${cy + s * 0.42}C${cx - s * 0.75} ${cy} ${cx - s * 0.5} ${cy - s * 0.58} ${cx} ${cy - s * 0.2}C${cx + s * 0.5} ${cy - s * 0.58} ${cx + s * 0.75} ${cy} ${cx} ${cy + s * 0.42}Z" ${attrs}/>`;

/** Arche en plein cintre : un polygone, pour une découpe nette, puis son liseré par-dessus. */
export const archPoints = (w: number, h: number, dx = 0, dy = 0) => {
  const r = w / 2;
  const curve = Array.from({ length: 25 }, (_, i) => { const t = Math.PI * (1 + i / 24); return [dx + r + r * Math.cos(t), dy + r + r * Math.sin(t)]; });
  return [...curve, [dx + w, dy + h], [dx, dy + h]];
};
export const archLine = (x: number, y: number, w: number, h: number, color: string, width: number) =>
  `<polygon points="${archPoints(w, h, x, y).map(([px, py]) => `${Math.round(px)},${Math.round(py)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;

export function coupleLayout(style: BondComposition, ctx: CoupleCtx): ReactNode {
  const { W, H, u, M, landscape, c1, c2, list, abs, img, Portrait, Inset, NameTag, Title, Meta } = ctx;
  const [A, B] = list;
  const squat = !landscape && H / W < 1.15;
  /** Place prise par la citation et la présentation : les portraits la cèdent au texte. */
  const extraH = landscape ? 0 : Math.max(0, ctx.metaH - 60 * u);
  const R = Math.round;
  const art = (inner: string) => img(svg(W, H, inner));
  const full = (background: CSSProperties) => abs(0, 0, W, H, background);
  const clip = (p: Person, x: number, y: number, w: number, h: number, style: CSSProperties = {}, k?: string, shape?: number[][]) =>
    abs(x, y, w, h, { ...(shape ? {} : { overflow: "hidden" as const }), ...style }, <Portrait p={p} w={R(w)} h={R(h)} shape={shape} />, k);
  /** Titre et pied empilés dans une zone réservée. */
  const words = (x: number, y: number, w: number, h: number, o: { align?: "left" | "center"; color?: string; max?: number; lines?: number; justify?: string; meta?: boolean } = {}) =>
    abs(x, y, w, h, { flexDirection: "column", justifyContent: o.justify ?? "center", alignItems: o.align === "left" ? "flex-start" : "center" }, <>
      <Title width={R(w)} align={o.align ?? "center"} color={o.color ?? PAPER} max={o.max ?? 110} lines={o.lines ?? 2} />
      {o.meta === false ? null : <div style={{ display: "flex", marginTop: 14 * u }}><Meta width={R(w)} align={o.align ?? "center"} color={o.color ?? PAPER} /></div>}
    </>);
  const name = (p: Person, x: number, y: number, w: number, o: { align?: Align; color?: string; max?: number; lines?: number; h?: number } = {}) =>
    abs(x, y, w, o.h ?? 130 * u, { justifyContent: o.align === "right" ? "flex-end" : o.align === "left" ? "flex-start" : "center" },
      <NameTag p={p} width={R(w)} align={o.align ?? "center"} color={o.color ?? PAPER} max={o.max ?? 60} lines={o.lines ?? 1} />);

  const archClip = (p: Person, x: number, y: number, w: number, h: number, k: string) =>
    clip(p, x, y, w, h, {}, k, archPoints(w, h));
    switch (style) {
    /* Deux alliances : portraits ronds cerclés d'or qui s'entrelacent. */
    case "love-eternal": {
      const d = landscape ? H * 0.58 : Math.min((W - 2 * M) * 0.56, H * 0.34);
      const a = landscape ? { x: M, y: (H - d - 150 * u) / 2 } : { x: M, y: M };
      const b = landscape ? { x: M + d * 0.78, y: a.y } : { x: W - M - d, y: M + d * 0.62 };
      const ring = (p: Person, q: { x: number; y: number }, k: string) => <>
        {abs(q.x, q.y, d, d, { borderRadius: d, background: GOLD_SOFT, boxShadow: `0 ${16 * u}px ${40 * u}px ${hexA(INK, 0.6)}` }, null, `${k}r`)}
        {clip(p, q.x + 9 * u, q.y + 9 * u, d - 18 * u, d - 18 * u, {}, k, circlePoints(d - 18 * u))}
      </>;
      const tx = landscape ? b.x + d + 40 * u : M, ty = landscape ? M : b.y + d + 24 * u;
      return <>
        {full({ backgroundImage: "linear-gradient(160deg, #4a0f24 0%, #17060f 100%)" })}
        {art(`<g fill="none" stroke="${GOLD_SOFT}" stroke-opacity=".35" stroke-width="${2 * u}"><circle cx="${a.x + d / 2}" cy="${a.y + d / 2}" r="${d * 0.62}"/><circle cx="${b.x + d / 2}" cy="${b.y + d / 2}" r="${d * 0.62}"/></g>`)}
        {ring(A, a, "a")}{ring(B, b, "b")}
        <Inset p={A} w={R(d * 0.22)} x={a.x} y={a.y + d * 0.66} rot={-6} />
        <Inset p={B} w={R(d * 0.22)} x={b.x + d * 0.76} y={b.y + d * 0.66} rot={6} />
        {landscape
          ? <>{name(A, a.x, a.y + d + 30 * u, d * 0.76)}{name(B, b.x + d * 0.24, b.y + d + 30 * u, d * 0.76)}</>
          : <>{name(A, a.x + d + 24 * u, a.y + d * 0.16, W - M - (a.x + d + 24 * u), { align: "left", lines: 2, h: 200 * u })}{name(B, M, b.y + d * 0.6, b.x - M - 24 * u, { align: "right", lines: 2, h: 200 * u })}</>}
        {words(tx, ty, landscape ? W - tx - M : W - 2 * M, H - M - ty, { color: PAPER, max: 100 })}
      </>;
    }

    /* Album : deux clichés légendés à la main, reliés par un chemin en pointillés. */
    case "love-story": {
      const left = landscape ? W * 0.36 : 0;
      const pw = landscape ? (W - left - 3 * M) / 2 : (W - 2 * M - 36 * u) / 2;
      const cap = 130 * u;
      const ph = landscape ? Math.min(pw * 1.35, H - 2 * M - cap - 60 * u) : Math.min(pw * 1.55, H * 0.48);
      // Les clichés sont centrés dans la hauteur : pas de vide en bas des formats hauts.
      const head = landscape ? M : Math.max(H * 0.22, (H - ph - cap - 40 * u) * 0.52);
      const ax = landscape ? left : M, bx = ax + pw + (landscape ? M : 36 * u);
      const ay = landscape ? (H - ph - cap - 40 * u) / 2 : head, by = ay + 40 * u;
      const polaroid = (p: Person, x: number, y: number, rot: number, k: string) => abs(x, y, pw, ph + cap, { background: "#fffdf8", border: `${2 * u}px solid ${hexA(INK, 0.25)}`, boxShadow: `${10 * u}px ${14 * u}px ${26 * u}px ${hexA(INK, 0.28)}`, transform: `rotate(${rot}deg)`, flexDirection: "column", alignItems: "center", padding: `${16 * u}px ${16 * u}px 0` }, <>
        <div style={{ display: "flex", overflow: "hidden", width: R(pw - 36 * u), height: R(ph - 16 * u) }}><Portrait p={p} w={R(pw - 36 * u)} h={R(ph - 16 * u)} /></div>
        <div style={{ display: "flex", marginTop: 8 * u }}><NameTag p={p} width={R(pw - 40 * u)} align="center" color={INK} max={62} lines={1} /></div>
      </>, k);
      return <>
        {full({ background: "#f6ead8" })}
        {art(`<path d="M${ax + pw * 0.4} ${ay + ph + cap + 20 * u}C${ax + pw} ${ay + ph + cap + 110 * u} ${bx} ${ay - 60 * u} ${bx + pw * 0.6} ${by - 18 * u}" fill="none" stroke="#b4324a" stroke-width="${4 * u}" stroke-dasharray="${14 * u} ${12 * u}"/>${heart(bx + pw * 0.66, by - 24 * u, 46 * u, 'fill="#b4324a"')}`)}
        {polaroid(A, ax, ay, -2.5, "a")}{polaroid(B, bx, by, 2.5, "b")}
        <Inset p={A} w={R(pw * 0.24)} x={ax + 4 * u} y={ay + 24 * u} rot={-7} />
        <Inset p={B} w={R(pw * 0.24)} x={bx + pw * 0.7} y={by + 24 * u} rot={7} />
        {landscape
          ? words(M, M, left - 2 * M, H - 2 * M, { align: "left", color: INK, max: 110, lines: 3 })
          : <>
            {words(M, M, W - 2 * M, head - M - 30 * u, { color: INK, max: 110, meta: false, justify: "flex-end" })}
            {abs(M, by + ph + cap + 20 * u, W - 2 * M, H - M - (by + ph + cap + 20 * u), { alignItems: "center", justifyContent: "center" }, <Meta width={R(W - 2 * M)} align="center" color={INK} />)}
          </>}
      </>;
    }

    /* Fil rouge : deux coins opposés, un seul fil qui les noue. */
    case "love-thread": {
      const pw = landscape ? H * 0.62 : W * 0.56;
      const foot = landscape ? 0 : Math.max(60 * u, ctx.metaH);
      const ph = landscape ? H - 2 * M - 130 * u : Math.min(pw * 1.3, H * 0.4, (H - 2 * M - foot - 40 * u) / 2);
      const a = { x: M, y: M }, b = landscape ? { x: W - M - pw, y: M } : { x: W - M - pw, y: H - M - foot - ph };
      const frame = { border: `${R(3 * u)}px solid ${hexA(PAPER, 0.85)}`, boxShadow: `0 ${20 * u}px ${44 * u}px ${hexA(INK, 0.7)}` };
      const thread = landscape
        ? `M${a.x + pw} ${H * 0.3}C${W * 0.46} ${H * 0.02} ${W * 0.4} ${H * 0.3} ${W * 0.5} ${H * 0.2}C${W * 0.6} ${H * 0.1} ${W * 0.54} ${H * 0.4} ${b.x} ${H * 0.3}`
        : `M${a.x + pw * 0.75} ${a.y + ph}C${W * 0.98} ${H * 0.42} ${W * 0.3} ${H * 0.44} ${W * 0.5} ${H * 0.5}C${W * 0.7} ${H * 0.56} ${W * 0.06} ${H * 0.55} ${b.x + pw * 0.25} ${b.y}`;
      const narrow = W - 3 * M - pw;
      return <>
        {full({ backgroundImage: "linear-gradient(200deg, #1c1420 0%, #07060a 100%)" })}
        {clip(A, a.x, a.y, pw, ph, frame, "a")}{clip(B, b.x, b.y, pw, ph, frame, "b")}
        {art(`<path d="${thread}" fill="none" stroke="#e0243a" stroke-width="${6 * u}" stroke-linecap="round"/><circle cx="${W * 0.5}" cy="${landscape ? H * 0.2 : H * 0.5}" r="${13 * u}" fill="#e0243a"/>`)}
        <Inset p={A} w={R(pw * 0.2)} x={a.x + 16 * u} y={a.y + 16 * u} rot={-5} />
        <Inset p={B} w={R(pw * 0.2)} x={b.x + pw * 0.74} y={b.y + 16 * u} rot={5} />
        {landscape
          ? <>
            {name(A, a.x, a.y + ph + 20 * u, pw)}{name(B, b.x, b.y + ph + 20 * u, pw)}
            {words(a.x + pw + 40 * u, H * 0.42, W - 2 * (M + pw + 40 * u), H * 0.58 - M, { max: 90, lines: 3 })}
          </>
          : <>
            {name(A, a.x + pw + M, a.y + ph - 210 * u, narrow, { align: "left", lines: 2, h: 210 * u })}
            {name(B, M, b.y, narrow, { align: "right", lines: 2, h: 150 * u })}
            {words(M, b.y + 150 * u, narrow, ph - 150 * u, { align: "left", max: squat ? 52 : 76, lines: 3, justify: "flex-end", meta: false })}
            {abs(M, H - M - foot, W - 2 * M, foot, { alignItems: "center", justifyContent: "flex-end" }, <Meta width={R(W - 2 * M)} align="center" color={PAPER} />)}
          </>}
      </>;
    }

    /* Grand écran : deux visages plein cadre, bandes noires, générique. */
    case "love-cinema": {
      const top = R(H * 0.09), bottom = R(H * (landscape || squat ? 0.27 : 0.24));
      const ph = H - top - bottom, half = W / 2;
      return <>
        {full({ background: "#050406" })}
        {clip(A, 0, top, half, ph, {}, "a")}{clip(B, half, top, half, ph, {}, "b")}
        {abs(0, top, W, ph, { backgroundImage: "linear-gradient(90deg, rgba(255,140,60,0.22) 0%, rgba(80,30,90,0.05) 50%, rgba(40,90,200,0.22) 100%)" })}
        {abs(0, top + ph * 0.42, W, ph * 0.22, { backgroundImage: "linear-gradient(180deg, rgba(5,4,6,0) 0%, rgba(5,4,6,0.86) 100%)" })}
        {abs(0, top + ph * 0.64 - 1, W, ph * 0.36 + 3, { backgroundImage: "linear-gradient(180deg, rgba(5,4,6,0.86) 0%, rgba(5,4,6,0.96) 100%)" })}
        <Inset p={A} w={R(Math.min(W, H) * 0.13)} x={M} y={top + 24 * u} rot={-3} />
        <Inset p={B} w={R(Math.min(W, H) * 0.13)} x={W - M - Math.min(W, H) * 0.13 - 16 * u} y={top + 24 * u} rot={3} />
        {words(M, top + ph * 0.58, W - 2 * M, ph * 0.42, { max: landscape ? 120 : 140, meta: false, justify: "flex-end" })}
        {name(A, M, H - bottom + 24 * u, half - 2 * M, { h: 120 * u })}
        {name(B, half + M, H - bottom + 24 * u, half - 2 * M, { h: 120 * u })}
        {abs(M, H - bottom + 150 * u, W - 2 * M, Math.max(40 * u, bottom - 160 * u), { alignItems: "center", justifyContent: "center" }, <Meta width={R(W - 2 * M)} align="center" color={PAPER} />)}
      </>;
    }

    /* Case de romance : trame, deux cases inclinées, cœurs et grand lettrage. */
    case "love-manga": {
      const area = landscape ? { x: M, y: M, w: W * 0.62, h: H - 2 * M } : { x: M, y: M, w: W - 2 * M, h: H * (squat ? 0.55 : 0.68) - extraH };
      const g = 18 * u, s = area.w * 0.07, half = area.w / 2;
      const aw = half + s - g / 2, bx = area.x + half - s + g / 2;
      const pa = [[0, 0], [aw, 0], [aw - 2 * s, area.h], [0, area.h]];
      const pb = [[2 * s, 0], [aw, 0], [aw, area.h], [0, area.h]];
      const line = (pts: string) => `<polygon points="${pts}" fill="none" stroke="${INK}" stroke-width="${7 * u}"/>`;
      const dot = 22 * u;
      const tone = `<defs><pattern id="t" width="${dot}" height="${dot}" patternUnits="userSpaceOnUse"><circle cx="${dot / 2}" cy="${dot / 2}" r="${3.4 * u}" fill="#d94f78" fill-opacity=".28"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#t)"/>`;
      const tx = landscape ? area.x + area.w + M : M, ty = landscape ? M : area.y + area.h + 20 * u;
      const caption = (p: Person, x: number, w: number, rot: number, k: string) => abs(x, area.y + area.h - 130 * u, w, 100 * u, { justifyContent: "center", alignItems: "center" },
        <div style={{ display: "flex", background: "#fff", border: `${R(4 * u)}px solid ${INK}`, padding: `${6 * u}px ${18 * u}px`, transform: `rotate(${rot}deg)` }}>
          <NameTag p={p} width={R(w - 60 * u)} align="center" color={INK} max={46} lines={1} />
        </div>, k);
      return <>
        {full({ background: "#fff6f8" })}
        {art(tone)}
        {clip(A, area.x, area.y, aw, area.h, {}, "a", pa)}
        {clip(B, bx, area.y, aw, area.h, {}, "b", pb)}
        {art(line(`${area.x},${area.y} ${area.x + aw},${area.y} ${area.x + aw - 2 * s},${area.y + area.h} ${area.x},${area.y + area.h}`) + line(`${bx + 2 * s},${area.y} ${bx + aw},${area.y} ${bx + aw},${area.y + area.h} ${bx},${area.y + area.h}`) + heart(area.x + half + s * 0.9, area.y + 34 * u, 90 * u, `fill="#d94f78" stroke="${INK}" stroke-width="${5 * u}"`) + heart(area.x + half - s * 0.2, area.y + area.h * 0.5, 54 * u, `fill="#fff" stroke="#d94f78" stroke-width="${5 * u}"`))}
        <Inset p={A} w={R(aw * 0.22)} x={area.x + 18 * u} y={area.y + 18 * u} rot={-6} />
        <Inset p={B} w={R(aw * 0.22)} x={area.x + area.w - aw * 0.22 - 34 * u} y={area.y + 18 * u} rot={6} />
        {caption(A, area.x, half - s, -2, "na")}{caption(B, area.x + half, half, 2, "nb")}
        {words(tx, ty, landscape ? W - tx - M : W - 2 * M, H - M - ty, { color: INK, max: landscape ? 100 : 130, lines: landscape ? 3 : 2 })}
      </>;
    }

    /* Deux mondes : le fond partagé aux couleurs de chacun, un cœur sur la couture. */
    case "love-worlds": {
      const pw = landscape ? W * 0.3 : (W - 3 * M) / 2;
      const ph = landscape ? H - 2 * M - 120 * u : H * (squat ? 0.52 : 0.55) - extraH;
      const a = { x: M, y: M }, b = { x: W - M - pw, y: M };
      const hs = (landscape ? 190 : 170) * u;
      const hy = landscape ? H * 0.22 : a.y + ph * 0.5;
      const ty = landscape ? H * 0.38 : a.y + ph + 140 * u;
      return <>
        {abs(0, 0, W / 2, H, { background: hexA(c1, 1) })}
        {abs(W / 2, 0, W / 2, H, { background: hexA(c2, 1) })}
        {full({ backgroundImage: "linear-gradient(180deg, rgba(8,6,12,0.25) 0%, rgba(8,6,12,0.82) 100%)" })}
        {archClip(A, a.x, a.y, pw, ph, "a")}{archClip(B, b.x, b.y, pw, ph, "b")}
        {art(archLine(a.x, a.y, pw, ph, PAPER, 7 * u) + archLine(b.x, b.y, pw, ph, PAPER, 7 * u) + heart(W / 2, hy, hs, `fill="${PAPER}" stroke="${INK}" stroke-width="${6 * u}"`) + heart(W / 2, hy, hs * 0.55, 'fill="#d93a5b"'))}
        <Inset p={A} w={R(pw * 0.24)} x={a.x + 14 * u} y={a.y + ph - pw * 0.29 - 36 * u} rot={-5} />
        <Inset p={B} w={R(pw * 0.24)} x={b.x + pw * 0.68} y={b.y + ph - pw * 0.29 - 36 * u} rot={5} />
        {name(A, a.x, a.y + ph + 20 * u, pw, { h: 120 * u })}{name(B, b.x, b.y + ph + 20 * u, pw, { h: 120 * u })}
        {words(landscape ? a.x + pw + 30 * u : M, ty, landscape ? W - 2 * (M + pw + 30 * u) : W - 2 * M, H - M - ty, { max: landscape ? 90 : 110, lines: landscape ? 3 : 2 })}
      </>;
    }

    /* Couple royal : velours, double filet d'or, couronne, deux arches. */
    case "love-royal": {
      const crown = (cx: number, y: number, s: number) => `<path d="M${cx - s} ${y + s}L${cx - s * 1.15} ${y + s * 0.1}L${cx - s * 0.45} ${y + s * 0.52}L${cx} ${y - s * 0.1}L${cx + s * 0.45} ${y + s * 0.52}L${cx + s * 1.15} ${y + s * 0.1}L${cx + s} ${y + s}Z" fill="${GOLD_SOFT}"/><rect x="${cx - s}" y="${y + s * 1.08}" width="${2 * s}" height="${s * 0.18}" fill="${GOLD_SOFT}"/>`;
      const inset = 22 * u;
      const pw = landscape ? W * 0.24 : (W - 2 * M - 3 * inset) / 2;
      const top = landscape ? M + inset * 2 : M + 150 * u;
      const ph = landscape ? H - top - M - 170 * u : H * (squat ? 0.38 : 0.48) - extraH * 0.8;
      const a = { x: M + inset, y: top }, b = { x: W - M - inset - pw, y: top };
      const ty = landscape ? H * 0.34 : top + ph + 170 * u;
      return <>
        {full({ backgroundImage: "linear-gradient(170deg, #2d1150 0%, #120620 100%)" })}
        {art(`<g fill="none" stroke="${GOLD_SOFT}"><rect x="${M * 0.5}" y="${M * 0.5}" width="${W - M}" height="${H - M}" stroke-width="${5 * u}"/><rect x="${M * 0.5 + 14 * u}" y="${M * 0.5 + 14 * u}" width="${W - M - 28 * u}" height="${H - M - 28 * u}" stroke-width="${1.5 * u}"/></g>${crown(W / 2, landscape ? H * 0.13 : M + 34 * u, (landscape ? 90 : 60) * u)}`)}
        {archClip(A, a.x, a.y, pw, ph, "a")}{archClip(B, b.x, b.y, pw, ph, "b")}
        {art(archLine(a.x, a.y, pw, ph, GOLD_SOFT, 6 * u) + archLine(b.x, b.y, pw, ph, GOLD_SOFT, 6 * u))}
        <Inset p={A} w={R(pw * 0.24)} x={a.x + 12 * u} y={a.y + ph - pw * 0.29 - 32 * u} rot={0} />
        <Inset p={B} w={R(pw * 0.24)} x={b.x + pw * 0.69} y={b.y + ph - pw * 0.29 - 32 * u} rot={0} />
        {name({ ...A, rankLogo: null }, a.x, a.y + ph + 16 * u, pw, { color: GOLD_SOFT, h: 150 * u, lines: 2 })}{name({ ...B, rankLogo: null }, b.x, b.y + ph + 16 * u, pw, { color: GOLD_SOFT, h: 150 * u, lines: 2 })}
        {words(landscape ? a.x + pw + 30 * u : M + inset, ty, landscape ? W - 2 * (a.x + pw + 30 * u) : W - 2 * (M + inset), H - M - inset - ty, { color: PAPER, max: landscape ? 80 : 96, lines: landscape ? 3 : 2 })}
      </>;
    }

    /* Au quotidien : papier clair, deux photos scotchées, écriture à la main. */
    default: {
      const left = landscape ? W * 0.34 : 0;
      const pw = landscape ? (W - left - 3 * M) / 2 : (W - 2 * M) * 0.52;
      const ph = landscape ? H - 2 * M - 320 * u : H * (squat ? 0.38 : 0.43);
      const a = landscape ? { x: left, y: M + 30 * u } : { x: M, y: H * (squat ? 0.3 : 0.24) };
      const b = landscape ? { x: left + pw + M, y: M + 150 * u } : { x: W - M - pw, y: H * (squat ? 0.43 : 0.38) };
      const photo = (p: Person, q: { x: number; y: number }, rot: number, k: string) => clip(p, q.x, q.y, pw, ph, { border: `${R(14 * u)}px solid #fff`, boxShadow: `${8 * u}px ${12 * u}px ${24 * u}px ${hexA(INK, 0.22)}`, transform: `rotate(${rot}deg)` }, k);
      const tape = (x: number, y: number, color: string, rot: number, k: string) => abs(x, y, 150 * u, 42 * u, { background: hexA(color, 0.62), transform: `rotate(${rot}deg)` }, null, k);
      return <>
        {full({ background: "#fdf3ea" })}
        {art(`<g fill="none" stroke="#e58a6b" stroke-width="${4 * u}" stroke-linecap="round">${heart(W - M - 50 * u, landscape ? H - M - 60 * u : H * 0.2, 60 * u, "")}<path d="M${M} ${H - M}q${30 * u} ${-26 * u} ${60 * u} 0t${60 * u} 0t${60 * u} 0"/></g>`)}
        {photo(A, a, -3, "a")}{photo(B, b, 3, "b")}
        {tape(a.x + pw / 2 - 75 * u, a.y - 18 * u, c1, -5, "ta")}{tape(b.x + pw / 2 - 75 * u, b.y - 18 * u, c2, 6, "tb")}
        <Inset p={A} w={R(pw * 0.24)} x={a.x + 18 * u} y={a.y + 40 * u} rot={-8} />
        <Inset p={B} w={R(pw * 0.24)} x={b.x + pw * 0.68} y={b.y + 40 * u} rot={8} />
        {name(A, a.x, a.y + ph + 22 * u, pw - 50 * u, { color: INK, h: 120 * u })}
        {landscape ? name(B, b.x, b.y + ph + 22 * u, pw, { color: INK, h: 110 * u }) : name(B, b.x + 30 * u, b.y - 130 * u, pw - 30 * u, { color: INK, h: 100 * u })}
        {landscape
          ? words(M, M, left - 2 * M, H - 2 * M - 60 * u, { align: "left", color: INK, max: 120, lines: 3 })
          : <>
            {words(M, M, W - 2 * M, a.y - M - 30 * u, { color: INK, max: squat ? 92 : 128, lines: squat ? 1 : 2, meta: false, justify: "flex-end" })}
            {abs(M, b.y + ph + 30 * u, W - 2 * M, H - M - 30 * u - (b.y + ph + 30 * u), { alignItems: "center", justifyContent: "flex-end" }, <Meta width={R(W - 2 * M)} align="center" color={INK} />)}
          </>}
      </>;
    }
  }
}

/* ------------------------------------------------------------------ Illustration commune */

/** L'illustration importée par l'admin en grand, jamais recadrée ; les portraits en médaillons dessous. */
export function illustrationLayout(src: string | null, ctx: CoupleCtx): ReactNode {
  const { W, H, u, M, landscape, c1, c2, list, abs, img, Portrait, Title, Meta, showNames } = ctx;
  const R = Math.round;
  const perRow = landscape ? Math.min(list.length, 8) : Math.min(list.length, 4);
  const rows = Math.ceil(list.length / perRow);
  const cell = (W - 2 * M) / Math.max(perRow, 2);
  const d = Math.floor(Math.min(110 * u, cell / 2 - 12 * u, (H * 0.16) / rows));
  const rowH = d + 48 * u;
  const head = (landscape ? 134 : 200) * u;
  const footText = Math.max(60 * u, ctx.metaH);
  const foot = Math.round(head + rows * rowH + footText + M);
  const art = H - foot;
  const medal = (p: Person, face: Person["main"], k: string) => !face?.pic ? null : (
    <div key={k} style={{ display: "flex", width: d, height: d, borderRadius: d, background: PAPER, alignItems: "center", justifyContent: "center", margin: `0 ${4 * u}px` }}>
      <Portrait p={{ ...p, main: face }} w={d - 2 * R(3 * u)} h={d - 2 * R(3 * u)} shape={circlePoints(d - 2 * R(3 * u))} />
    </div>
  );
  return <>
    {abs(0, 0, W, H, { background: INK })}
    {abs(0, 0, W, art, { backgroundImage: `linear-gradient(135deg, ${hexA(c1, 0.35)} 0%, ${hexA(c2, 0.35)} 100%)` })}
    {img(src, 0, 0, W, art, { objectFit: "contain" })}
    {abs(0, art, W, 6 * u, { backgroundImage: `linear-gradient(90deg, ${c1} 0%, ${c2} 100%)` })}
    {abs(M, art + 18 * u, W - 2 * M, (landscape ? 110 : 170) * u, { alignItems: "center", justifyContent: "center" }, <Title width={R(W - 2 * M)} align="center" color={PAPER} max={landscape ? 70 : 88} lines={landscape ? 1 : 2} />)}
    {abs(M, art + head, W - 2 * M, rows * rowH, { flexWrap: "wrap", justifyContent: "center", alignContent: "flex-start" },
      list.map((p, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: R((W - 2 * M) / perRow), height: rowH }}>
          <div style={{ display: "flex", justifyContent: "center" }}>{medal(p, p.main, "m")}{medal(p, p.alt, "a")}</div>
          {showNames && <div style={{ display: "flex", justifyContent: "center", marginTop: 6 * u, width: R((W - 2 * M) / perRow), overflow: "hidden", whiteSpace: "nowrap", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: R(24 * u), textTransform: "uppercase", color: PAPER }}>{p.name}</div>}
        </div>
      )))}
    {abs(M, H - M - footText, W - 2 * M, footText, { justifyContent: "center", alignItems: "flex-end" }, <Meta width={R(W - 2 * M)} align="center" color={PAPER} />)}
  </>;
}

/* ------------------------------------------------------------------ Liseré par type de relation */

type Motif = "coeur" | "entailles" | "petales" | "etoiles" | "losanges" | "tirets";
const MOTIF: Record<BondIdentity, Motif> = {
  eternal: "coeur", brotherhood: "entailles", sisterhood: "petales", nakama: "etoiles", bestfriends: "etoiles", rivals: "entailles",
  impact: "entailles", legacy: "losanges", family: "petales", synergy: "tirets", united: "tirets", guardian: "losanges",
  resonance: "tirets", universe: "tirets", glory: "etoiles", custom: "tirets",
};

/** Bande fine en tête et en pied, dans la marge : la signature visible du type de lien. */
export function identityEdge(identity: BondIdentity, W: number, H: number, u: number, color: string): string {
  const h = Math.round(18 * u), step = 44 * u, n = Math.ceil(W / step);
  const mark = (x: number, cy: number) => {
    const r = h * 0.34;
    switch (MOTIF[identity]) {
      case "coeur": return heart(x, cy, h * 0.9, `fill="${PAPER}"`);
      case "entailles": return `<polygon points="${x - r * 1.6},${cy + r} ${x + r * 0.4},${cy - r} ${x + r * 1.6},${cy - r} ${x - r * 0.4},${cy + r}" fill="${PAPER}"/>`;
      case "petales": return `<ellipse cx="${x}" cy="${cy}" rx="${r * 1.4}" ry="${r * 0.7}" fill="${PAPER}" transform="rotate(-28 ${x} ${cy})"/>`;
      case "etoiles": return `<polygon points="${x},${cy - r * 1.3} ${x + r * 0.35},${cy - r * 0.35} ${x + r * 1.3},${cy} ${x + r * 0.35},${cy + r * 0.35} ${x},${cy + r * 1.3} ${x - r * 0.35},${cy + r * 0.35} ${x - r * 1.3},${cy} ${x - r * 0.35},${cy - r * 0.35}" fill="${PAPER}"/>`;
      case "losanges": return `<polygon points="${x},${cy - r * 1.2} ${x + r},${cy} ${x},${cy + r * 1.2} ${x - r},${cy}" fill="${PAPER}"/>`;
      default: return `<rect x="${x - r * 1.5}" y="${cy - r * 0.35}" width="${r * 3}" height="${r * 0.7}" fill="${PAPER}"/>`;
    }
  };
  const band = (y: number) => `<rect x="0" y="${y}" width="${W}" height="${h}" fill="${color}"/>` + Array.from({ length: n }, (_, i) => mark(i * step + step / 2, y + h / 2)).join("");
  return svg(W, H, band(0) + band(H - h));
}

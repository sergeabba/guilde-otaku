/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Planche : chapitre de présentation d'un personnage, à la manière des pages d'ouverture et des
// databooks shōnen (références : design/references, pages de présentation Fairy Tail, Bleach,
// Naruto, One Piece). Pas un tableau d'informations encadré : une composition qui se lit.
//
// Planche 1 (ouverture, couleur) : grande case du personnage qui sort de son cadre, titre lettré,
// case du portrait réel cadré sur le visage, narration en cartouches décalés, gros plan tramé sur
// toute la largeur. Planches suivantes (noir et blanc) : chaque pouvoir a sa case illustrée (trame
// tirée du vrai portrait, lignes de vitesse, cercle magique, bulle où le nom est crié), puis fiche
// de combat, palmarès, œuvre préférée et case de fin. Aucune information n'est ajoutée : les mots
// lettrés sont ceux de la fiche (biographie, noms et effets des pouvoirs).
import type { ReactNode } from "react";
import type { ExportBundle } from "../bundle";
import type { ExportFormat } from "../options";
import { FORMAT_SIZE } from "../options";
import { HANKO, INK, PAPER, actionLinesUri, burstUri, circleUri, glyphUri, rasterized, speedUri, svgUri, toneUri } from "../visuals";
import { screentone, newsprint } from "../assets";
import { Abs, F, FILE, Lame, awardLine, fitLogo, mix, onAccent, splitName, type Page } from "./kit";
import { blockHeight, fitSize, lineCount, textWidth } from "../measure";

type Pt = [number, number];
type Cell = { x: number; y: number; w: number; h: number; pts: Pt[] };
interface Strip { key: string; min: number; grow: number; full?: boolean; render: (y: number, h: number) => Promise<ReactNode>; sfx?: string }

const WHITE = "#fffdf8";
const polyUri = (w: number, h: number, pts: Pt[], fill: string, stroke?: string, sw = 0) =>
  svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter"` : ""}/></svg>`);

/** Case quadrilatère : décalages horizontaux des coins (gouttières obliques). */
function quad(x: number, y: number, w: number, h: number, o: { tl?: number; tr?: number; br?: number; bl?: number } = {}): Cell {
  const { tl = 0, tr = 0, br = 0, bl = 0 } = o;
  const xs = [tl, w + tr, w + br, bl];
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  return { x: x + x0, y, w: x1 - x0, h, pts: [[tl - x0, 0], [w + tr - x0, 0], [w + br - x0, h], [bl - x0, h]] };
}

/** Bulle dessinée à la main : contour légèrement irrégulier, queue courbe vers `tail`. */
function inkBalloonUri(w: number, h: number, tail: Pt, seed: number): string {
  let r = seed * 7919 + 3;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const cx = w / 2, cy = h / 2, rx = w / 2 - 6, ry = h / 2 - 6;
  const ta = Math.atan2(tail[1] - cy, tail[0] - cx), gap = 0.2, n = 40;
  const at = (a: number, j = 1) => `${(cx + rx * j * Math.cos(a)).toFixed(1)} ${(cy + ry * j * Math.sin(a)).toFixed(1)}`;
  // Le contour part juste après la queue, fait le tour, puis revient par la queue.
  let d = `M${at(ta + gap)}`;
  for (let i = 1; i < n; i++) d += ` L${at(ta + gap + ((Math.PI * 2 - 2 * gap) * i) / n, 1 + (rnd() - 0.5) * 0.035)}`;
  const s = [cx + rx * Math.cos(ta - gap), cy + ry * Math.sin(ta - gap)], e = [cx + rx * Math.cos(ta + gap), cy + ry * Math.sin(ta + gap)];
  const bend = 0.22;
  d += ` L${at(ta - gap)} Q${((s[0] + tail[0]) / 2 - (tail[1] - s[1]) * bend).toFixed(1)} ${((s[1] + tail[1]) / 2 + (tail[0] - s[0]) * bend).toFixed(1)} ${tail[0]} ${tail[1]}`;
  d += ` Q${((e[0] + tail[0]) / 2 - (tail[1] - e[1]) * bend * 0.4).toFixed(1)} ${((e[1] + tail[1]) / 2 + (tail[0] - e[0]) * bend * 0.4).toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)} Z`;
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" overflow="visible"><path d="${d}" fill="#fff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/></svg>`);
}

/** Découpe une biographie en phrases (sans rien réécrire). */
function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…»)])\s+(?=[A-ZÀ-ÖØ-Ý«"(])/).map((s) => s.trim()).filter(Boolean);
}

export async function planche(b: ExportBundle, format: ExportFormat, scale: number): Promise<Page[]> {
  const { w: W, h: H } = FORMAT_SIZE[format];
  const { m, accent } = b;
  const a4 = format === "a4", story = format === "story";
  const k = a4 ? 1.08 : story ? 1.04 : 0.96;
  const M = a4 ? 70 : 44;
  const G = Math.round(14 * k);
  const top = M + 40 * k, foot = 56 * k;
  const X = M, CW = W - 2 * M;
  const avail = H - top - M - foot;
  const { main: nameMain, sub } = splitName(m.name);
  const alias = sub ?? m.alias;
  const deep = mix(accent, INK, 0.55);
  const SL = 34 * k; // inclinaison des gouttières obliques

  const Panel = ({ c, bg = WHITE, children }: { c: Cell; bg?: string; children?: ReactNode }) => (
    <Abs x={c.x} y={c.y} w={c.w} h={c.h} style={{ background: bg, maskImage: `url(${polyUri(c.w, c.h, c.pts, "#fff")})`, maskSize: `${c.w}px ${c.h}px`, maskRepeat: "no-repeat" }}>{children}</Abs>
  );
  const Border = ({ c, sw = 5 }: { c: Cell; sw?: number }) => {
    const p = 4, pts = c.pts.map(([x, y]) => [x + p, y + p] as Pt);
    return <img src={polyUri(c.w + 2 * p, c.h + 2 * p, pts, "none", INK, sw)} width={c.w + 2 * p} height={c.h + 2 * p} style={{ position: "absolute", left: c.x - p, top: c.y - p }} />;
  };
  const Fill = ({ src, c }: { src: string; c: { w: number; h: number } }) => <img src={src} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} />;
  const label = (t: string, color = INK, size = 16) => <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: size * k, letterSpacing: 2.5, color, textTransform: "uppercase" }}>{t}</span>;
  // Cartouche de narration : rectangle blanc cerné, texte de lettrage (condensé gras).
  const NARR_LH = 1.2, NARR_PAD = 12 * k;
  const narrH = (t: string, w: number, size: number) => blockHeight(t, FILE.uiBold, size, w - 2 * NARR_PAD, NARR_LH) + 2 * NARR_PAD * 0.8;
  const Narr = ({ x, y, w, size, children, dark }: { x: number; y: number; w: number; size: number; children: string; dark?: boolean }) => (
    <Abs x={x} y={y} w={w} style={{ padding: `${NARR_PAD * 0.8}px ${NARR_PAD}px`, background: dark ? INK : WHITE, border: `3px solid ${dark ? WHITE : INK}`, boxShadow: `4px 4px 0 ${INK}`, fontFamily: F.ui, fontWeight: 700, fontSize: size, lineHeight: NARR_LH, color: dark ? PAPER : INK }}>{children}</Abs>
  );

  // Images de travail : portrait principal (couleur), gros plan et illustrations (trame).
  const useCut = b.hasCut && b.main === "anime";
  const cut = useCut ? await b.cut(Math.round(CW * 0.66 * scale)) : null;
  const toned = async (w: number, h: number, zoom: number, which: "anime" | "real" = b.main, dy = 0) =>
    screentone((await b.smartPhoto(which, w, h, scale, zoom, dy)).src, { cell: Math.max(5, Math.round(5.5 * scale * k)) });

  // ── Répartition de la biographie (phrases entières, jamais coupées) ─────────────────
  const bio = sentences(m.bio || "");
  const realPanel = b.second ?? null;

  // ── Planche 1 : ouverture ────────────────────────────────────────────────────────
  // Découpage : grande case du personnage (gauche) ; colonne droite = narration à la hauteur de
  // son texte, puis case du regard (gros plan cadré sur le visage) qui prend le reste, pour ne
  // jamais laisser une case vide de trame. Bandeau bas en deux cases de largeurs différentes :
  // photo réelle (si présente) et personnage en action, la narration qui continue sur un fondu.
  const heroH = Math.round(avail * (story ? 0.6 : 0.64));
  const heroW = Math.round(CW * 0.6);
  const colX = X + heroW + G, colW = CW - heroW - G;
  const eyesY = top + heroH + G * 1.6, eyesH = avail - heroH - G * 1.6;
  const realW = realPanel ? Math.round(CW * (story ? 0.44 : 0.38)) : 0;
  const actX = X + (realPanel ? realW + G : 0), actW = CW - (realPanel ? realW + G : 0);
  const capH = 60 * k;
  const zones = [
    { w: colW - 2 * SL - 28 * k, h: heroH * 0.7 - 40 * k - capH, max: 4 },
    { w: Math.min(actW * 0.5, CW * 0.42), h: eyesH - 48 * k, max: 2 },
  ];
  let narrSize = 22 * k;
  let placed: string[][] = [];
  let rest: string[] = [];
  for (let size = 23 * k; size >= 16; size -= 0.5) {
    const out: string[][] = zones.map(() => []);
    let zi = 0, i = 0;
    while (i < bio.length && zi < zones.length) {
      const z = zones[zi], box = out[zi];
      // Un cartouche par phrase ; au-delà du nombre de cartouches, la phrase rejoint le dernier.
      const candidate = box.length < z.max ? [...box, bio[i]] : [...box.slice(0, -1), `${box[box.length - 1]} ${bio[i]}`];
      const hh = candidate.reduce((s, t) => s + narrH(t, z.w, size) + 14 * k, 0);
      if (hh <= z.h && z.w > 120) { out[zi] = candidate; i++; }
      else zi++;
    }
    placed = out; rest = bio.slice(i); narrSize = size;
    if (!rest.length) break;
  }
  // Une narration longue d'une seule phrase reste dans la colonne ; plusieurs phrases se
  // partagent entre la colonne et le bandeau (la lecture descend la planche).
  if (placed[0].length > 1 && !placed[1].length) placed = [placed[0].slice(0, -1), placed[0].slice(-1)];
  const colText = placed[0].reduce((s, t) => s + narrH(t, zones[0].w, narrSize) + 14 * k, 0);
  const cap = [m.birthday && `Anniversaire : ${m.birthday}`, m.country].filter(Boolean).join(" · ");
  const narrPanelH0 = Math.max(heroH * 0.34, 36 * k + colText + (cap ? capH : 16 * k));
  const regardH = heroH - narrPanelH0 - G;
  const hasRegard = regardH >= 150 * k;
  const narrPanelH = hasRegard ? narrPanelH0 : heroH;

  const strips: Strip[] = [];
  strips.push({
    key: "p1", min: avail, grow: 0, full: true,
    render: async () => {
      const hero = quad(X, top, heroW, heroH, { tr: SL / 2, br: -SL / 2 });
      const narr = quad(colX, top, colW, narrPanelH, { tl: SL / 2, bl: hasRegard ? SL / 4 : -SL / 2 });
      const regard = hasRegard ? quad(colX, top + narrPanelH + G, colW, regardH, { tl: SL / 4, bl: -SL / 2 }) : null;
      const real = realPanel ? quad(X, eyesY, realW, eyesH, { tr: SL / 2, br: -SL / 2 }) : null;
      const act = quad(actX, eyesY, actW, eyesH, realPanel ? { tl: SL / 2, bl: -SL / 2 } : {});
      const speed = await rasterized(speedUri(hero.w, hero.h, hero.w * 0.5, hero.h * 0.34, { n: 170, inner: 0.26, seed: m.id }), hero.w * scale, hero.h * scale, true);
      const heroTone = await rasterized(toneUri(hero.w, hero.h, accent, { step: 11, max: 0.5, fade: "radial" }), hero.w * scale, hero.h * scale, true);
      const heroPhoto = cut ? null : await b.smartPhoto(b.main, hero.w, hero.h, scale);
      const realImg = real ? await newsprint((await b.smartPhoto(realPanel!, real.w, real.h, scale, 1.1)).src) : null;
      const narrTone = await rasterized(toneUri(narr.w, narr.h, INK, { step: 9, max: 0.1, fade: "down" }), narr.w * scale, narr.h * scale, true);
      // Regard : gros plan sur le visage (trame pour un dessin, gris d'imprimerie pour une photo).
      const regardImg = regard ? (b.main === "anime" ? await toned(regard.w, regard.h, 2.1, "anime", -2) : await newsprint((await b.smartPhoto("real", regard.w, regard.h, scale, 1.8, -2)).src)) : null;
      // Action : plan taille, moins serré, fondu blanc sous la narration.
      const actImg = b.main === "anime" ? await toned(act.w, act.h, 1.3, "anime", 4) : await newsprint((await b.smartPhoto("real", act.w, act.h, scale, 1.2)).src);
      const actLines = await rasterized(actionLinesUri(act.w, act.h, -14, "rgba(13,12,16,.45)", m.id + 5), act.w * scale, act.h * scale, true);
      const e = placed[1];

      let cutEl: ReactNode = null;
      if (cut) {
        // Le buste repose sur le bas de la case ; la tête sort par le haut, au-dessus du titre de page.
        const r = cut.w / cut.h;
        let ch = hero.h * 1.1, cw = ch * r;
        if (cw > hero.w * 1.08) { cw = hero.w * 1.08; ch = cw / r; }
        // Marge de sécurité : le haut de la silhouette ne dépasse pas la marge de la page.
        const minTop = M * 0.5;
        const by0 = cut.box[1] / 100;
        if (hero.y + hero.h - ch - 5 + ch * by0 < minTop) { ch = (hero.y + hero.h - 5 - minTop) / (1 - by0); cw = ch * r; }
        cutEl = <img src={cut.src} width={cw} height={ch} style={{ position: "absolute", left: hero.x + (hero.w - cw) / 2, top: hero.y + hero.h - ch - 5, width: cw, height: ch }} />;
      }
      const nameW = heroW - 50;
      const nameSize = fitSize(nameMain, FILE.impact, { max: (story ? 96 : 104) * k, min: 44, width: nameW, lines: 2, upper: true });
      const nameLines = lineCount(nameMain.toUpperCase(), FILE.impact, nameSize, nameW * 0.97);
      // Capitales accentuées sur deux lignes : interligne ouvert, sinon l'accent touche la ligne du dessus.
      const nameLH = nameLines > 1 && /[ÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]/.test(nameMain.toUpperCase()) ? 1.08 : 0.94;
      const originFit = b.origin ? fitLogo(b.origin.logo, 200 * k, 64 * k) : null;
      const glyph = glyphUri(m.rank, accent);

      // Cartouches de la colonne : en escalier, comme une narration qui descend la case.
      let ny = narr.y + 26 * k;
      const narrEls = placed[0].map((t, i) => {
        const x = narr.x + SL / 2 + 10 + (i % 2 ? 18 * k : 0);
        const el = <Narr key={`n${i}`} x={x} y={ny} w={zones[0].w} size={narrSize}>{t}</Narr>;
        ny += narrH(t, zones[0].w, narrSize) + 14 * k;
        return el;
      });
      let ey = act.y + 22 * k;
      const actEls = e.map((t, i) => {
        const el = <Narr key={`e${i}`} x={act.x + (realPanel ? SL / 2 : 0) + 22 + (i % 2 ? 26 * k : 0)} y={ey} w={zones[1].w} size={narrSize}>{t}</Narr>;
        ey += narrH(t, zones[1].w, narrSize) + 14 * k;
        return el;
      });
      return (
        <>
          <Panel c={hero}>
            {heroPhoto ? <Fill src={heroPhoto.src} c={hero} /> : (<><Fill src={heroTone} c={hero} /><Fill src={speed} c={hero} /></>)}
          </Panel>
          <Panel c={narr}><Fill src={narrTone} c={narr} /></Panel>
          {regard && regardImg && <Panel c={regard}><Fill src={regardImg} c={regard} /></Panel>}
          {real && realImg && <Panel c={real}><Fill src={realImg} c={real} /></Panel>}
          <Panel c={act}>
            <Fill src={actImg} c={act} />
            {e.length > 0 && <div style={{ position: "absolute", left: 0, top: 0, width: act.w * 0.62, height: act.h, display: "flex", backgroundImage: `linear-gradient(90deg, ${WHITE} 58%, rgba(255,253,248,0))` }} />}
            {e.length > 0 && <img src={actLines} width={act.w * 0.62} height={act.h} style={{ position: "absolute", left: 0, top: 0, opacity: 0.5 }} />}
          </Panel>
          <Border c={hero} /><Border c={narr} /><Border c={act} />
          {regard && <Border c={regard} />}
          {real && <Border c={real} />}
          {cutEl}

          {/* Titre de chapitre et œuvre d'origine */}
          <Abs x={hero.x + 18} y={hero.y + 18} style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <Lame size={22 * k} bg={INK} color={PAPER}>{`Chapitre ${b.no}`}</Lame>
          </Abs>
          {b.origin && originFit && (
            <Abs x={hero.x + hero.w - originFit.w - 44} y={hero.y + 16} w={originFit.w + 20} h={originFit.h + 16} style={{ background: INK, border: `3px solid ${WHITE}`, alignItems: "center", justifyContent: "center" }}>
              <img src={b.origin.logo.src} width={originFit.w} height={originFit.h} />
            </Abs>
          )}
          {/* Titre lettré : le nom en capitales cernées, posé à cheval sur le bas de la case. */}
          <Abs x={hero.x + 16} y={hero.y + hero.h - nameLines * nameSize * nameLH - 56 * k} w={nameW} style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
              <div style={{ display: "flex", width: 46 * k, height: 46 * k, borderRadius: 30, background: INK, border: `3px solid ${accent}`, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                {glyph && <img src={glyph} width={30 * k} height={30 * k} />}
              </div>
              <Lame size={21 * k} bg={accent} color={onAccent(accent)} shadow={INK}>{m.romaji ? `${m.rank} · ${m.romaji}` : m.rank}</Lame>
            </div>
            <span style={{ fontFamily: F.impact, fontSize: nameSize, lineHeight: nameLH, color: WHITE, textTransform: "uppercase", WebkitTextStroke: `${Math.round(nameSize / 13)}px ${INK}`, letterSpacing: 1, transform: "rotate(-2deg)" }}>{nameMain}</span>
          </Abs>
          {alias && (
            <Abs x={hero.x + 22} y={hero.y + hero.h + 6} style={{ padding: `${4 * k}px 14px`, background: WHITE, border: `3px solid ${INK}`, boxShadow: `4px 4px 0 ${INK}`, fontFamily: F.hand, fontWeight: 700, fontSize: 30 * k, lineHeight: 1, color: INK, transform: "rotate(-2deg)" }}>{`dit « ${alias} »`}</Abs>
          )}
          {real && (
            <Abs x={real.x + 18} y={real.y + real.h - 52 * k} style={{ padding: `${5 * k}px 12px`, background: INK, color: PAPER, fontFamily: F.ui, fontWeight: 700, fontStyle: "italic", fontSize: 19 * k }}>{realPanel === "real" ? "Dans la vraie vie…" : "Côté anime…"}</Abs>
          )}

          {narrEls}
          {cap && <Abs x={narr.x + SL} y={narr.y + narr.h - capH + 6 * k} w={narr.w - 1.5 * SL} style={{ justifyContent: "flex-end", fontFamily: F.hand, fontWeight: 700, fontSize: 28 * k, color: INK, transform: "rotate(-3deg)" }}>{cap}</Abs>}
          {actEls}
        </>
      );
    },
  });

  // ── Suite de la narration (biographie longue) ─────────────────────────────────────
  if (rest.length) {
    const w = CW * 0.62;
    const text = rest.join(" ");
    const need = narrH(text, w, narrSize) + 60 * k;
    strips.push({
      key: "suite", min: Math.max(180 * k, need), grow: 0.3,
      render: async (y, h) => {
        const c = quad(X, y, CW, h);
        const img = await toned(c.w, c.h, 1.2);
        return (
          <>
            <Panel c={c}><Fill src={img} c={c} /></Panel>
            <Border c={c} />
            <Narr x={c.x + 24} y={c.y + (c.h - narrH(text, w, narrSize)) / 2} w={w} size={narrSize}>{text}</Narr>
          </>
        );
      },
    });
  }

  // ── Cases de pouvoirs : chacune sa mise en scène, en noir et blanc ──────────────────
  type Pw = { kind: string; nom: string; sens?: string; effet: string };
  const shout = (p: Pw, size: number, w: number) => blockHeight(`${p.nom} !`, FILE.impact, size, w, 1.02);

  // Bankai : grande case noire, lignes de vitesse blanches, personnage tramé dans une découpe oblique.
  if (m.bankai) {
    const p: Pw = { kind: "Bankai", ...m.bankai };
    const tw = CW * 0.5;
    const ns = fitSize(p.nom, FILE.impact, { max: 62 * k, min: 30, width: tw - 40, lines: 2, upper: true });
    const need = 120 * k + ns * 2.2 + (p.sens ? blockHeight(`« ${p.sens} »`, FILE.serifItalic, 22 * k, tw - 40, 1.3) + 10 : 0) + narrH(p.effet, tw - 10, 21 * k) + 40 * k;
    strips.push({
      key: "bankai", min: Math.max(avail * 0.4, need), grow: 1.2, sfx: "Dooon !",
      render: async (y, h) => {
        const c = quad(X, y, CW, h);
        const art = quad(X + CW * 0.44, y, CW * 0.56, h, { tl: 60 * k });
        const lines = await rasterized(speedUri(c.w, c.h, c.w * 0.72, c.h * 0.42, { color: "rgba(255,253,248,.85)", n: 140, inner: 0.2, seed: m.id + 3 }), c.w * scale, c.h * scale, true);
        const img = await toned(art.w, art.h, 1.25);
        const bw = Math.min(tw - 20, textWidth(`${p.nom} !`.toUpperCase(), FILE.impact, ns * 0.62) + 90), bh = ns * 0.62 * 1.2 * Math.max(1, lineCount(`${p.nom} !`.toUpperCase(), FILE.impact, ns * 0.62, bw - 70)) + 54;
        return (
          <>
            <Panel c={c} bg={INK}><Fill src={lines} c={c} /></Panel>
            <Panel c={art}><Fill src={img} c={art} /></Panel>
            <img src={polyUri(art.w + 8, art.h, art.pts.map(([px, py]) => [px + 4, py] as Pt), "none", WHITE, 8)} width={art.w + 8} height={art.h} style={{ position: "absolute", left: art.x - 4, top: art.y }} />
            <Border c={c} />
            <Abs x={c.x + 18} y={c.y + 18 * k} w={tw - 20} style={{ flexDirection: "column", alignItems: "flex-start", padding: "10px 14px 14px", background: INK, border: `3px solid ${WHITE}` }}>
              {label("Bankai", mix(accent, "#ffffff", 0.35), 20)}
              <span style={{ fontFamily: F.impact, fontSize: ns, lineHeight: 1.02, color: WHITE, textTransform: "uppercase", marginTop: 6, letterSpacing: 1 }}>{p.nom}</span>
              {p.sens && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 22 * k, lineHeight: 1.3, color: "rgba(244,239,228,.85)", marginTop: 8 }}>{`« ${p.sens} »`}</span>}
            </Abs>
            {/* La bulle du cri, dessinée, la queue vers le personnage. */}
            <img src={inkBalloonUri(bw, bh, [bw + 40, bh * 0.75], m.id)} width={bw} height={bh} style={{ position: "absolute", left: art.x - bw * 0.55, top: c.y + c.h * 0.46 - bh / 2 }} />
            <Abs x={art.x - bw * 0.55} y={c.y + c.h * 0.46 - bh / 2} w={bw} h={bh} style={{ alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 34px", fontFamily: F.impact, fontSize: ns * 0.62, lineHeight: 1.2, color: INK, textTransform: "uppercase" }}>{`${p.nom} !`}</Abs>
            <Narr x={c.x + 28} y={c.y + c.h - narrH(p.effet, tw - 10, 21 * k) - 24 * k} w={tw - 10} size={21 * k}>{p.effet}</Narr>
          </>
        );
      },
    });
  }

  // Coup spécial (case éclatée, gros plan tramé, nom crié) et fiche de combat côte à côte.
  const stats = m.stats ? ([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as [string, number][]) : null;
  if (m.special || stats) {
    const sp = m.special;
    const fw = stats && sp ? CW * 0.34 : CW;
    const sw = CW - (stats && sp ? fw + G : 0);
    const iw = sw * 0.62 - 40;
    const ns = sp ? fitSize(`${sp.name} !`, FILE.impact, { max: 46 * k, min: 26, width: sw * 0.5, lines: 3, upper: true }) : 0;
    const need = Math.max(sp ? shout({ kind: "", nom: sp.name, effet: "" }, ns, sw * 0.5) * 1.6 + 110 * k + narrH(sp.effect, iw, 20 * k) : 0, stats ? 300 * k : 0);
    strips.push({
      key: "special", min: sp ? Math.max(avail * 0.3, need) : 170 * k, grow: sp ? 1 : 0.15, sfx: sp ? "Baam !" : undefined,
      render: async (y, h) => {
        const out: ReactNode[] = [];
        if (sp) {
          const c = quad(X, y, sw, h, stats ? { tr: SL / 2, br: -SL / 2 } : {});
          const img = await toned(c.w, c.h, 2.1);
          const lines = await rasterized(actionLinesUri(c.w, c.h, -16, "rgba(13,12,16,.5)", m.id), c.w * scale, c.h * scale, true);
          const bw = sw * 0.58, bh = Math.min(h * 0.62, shout({ kind: "", nom: sp.name, effet: "" }, ns, bw * 0.62) + 120 * k);
          out.push(
            <Panel key="sp" c={c}>
              <Fill src={img} c={c} />
              <div style={{ position: "absolute", left: 0, top: 0, width: c.w * 0.62, height: c.h, display: "flex", backgroundImage: `linear-gradient(90deg, ${WHITE} 55%, rgba(255,253,248,0))` }} />
              <img src={lines} width={c.w * 0.62} height={c.h} style={{ position: "absolute", left: 0, top: 0, opacity: 0.55 }} />
            </Panel>,
            <Border key="spb" c={c} />,
            <Abs key="spl" x={c.x + 22} y={c.y + 20 * k}>{label("Coup spécial", deep, 18)}</Abs>,
            <img key="burst" src={burstUri(bw, bh, WHITE, INK, 22)} width={bw} height={bh} style={{ position: "absolute", left: c.x + 6, top: c.y + 44 * k }} />,
            <Abs key="bt" x={c.x + 6 + bw * 0.19} y={c.y + 44 * k} w={bw * 0.62} h={bh} style={{ alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: F.impact, fontSize: ns, lineHeight: 1.02, color: INK, textTransform: "uppercase", transform: "rotate(-4deg)" }}>{`${sp.name} !`}</Abs>,
            <Narr key="spe" x={c.x + 22} y={c.y + c.h - narrH(sp.effect, iw, 20 * k) - 20 * k} w={iw} size={20 * k}>{sp.effect}</Narr>,
          );
        }
        if (stats) {
          const c = quad(X + (sp ? sw + G : 0), y, sp ? fw : CW, h, sp ? { tl: SL / 2, bl: -SL / 2 } : {});
          const ix = c.x + (sp ? SL / 2 + 18 : 24), iwd = c.w - (sp ? SL + 36 : 48);
          const tone = await rasterized(toneUri(c.w, c.h, INK, { step: 8, max: 0.14, fade: "up" }), c.w * scale, c.h * scale, true);
          out.push(
            <Panel key="st" c={c}><Fill src={tone} c={c} /></Panel>,
            <Border key="stb" c={c} />,
            <Abs key="stt" x={ix} y={c.y + 22 * k} w={iwd} style={{ flexDirection: "column" }}>
              <span style={{ display: "flex", alignSelf: "flex-start", padding: "2px 10px", background: INK, color: PAPER, fontFamily: F.impact, fontSize: 30 * k, textTransform: "uppercase", marginBottom: 14 * k }}>Fiche de combat</span>
              <div style={{ display: "flex", flexDirection: sp ? "column" : "row" }}>
              {stats.map(([t, v], si) => (
                <div key={t} style={{ display: "flex", flexDirection: "column", marginBottom: 12 * k, ...(sp ? {} : { flex: 1, marginRight: si < 2 ? 28 * k : 0 }) }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    {label(t, INK, 17)}
                    <span style={{ fontFamily: F.impact, fontSize: 34 * k, lineHeight: 1, color: INK }}>{v}</span>
                  </div>
                  <div style={{ display: "flex", height: 16 * k, border: `3px solid ${INK}`, marginTop: 4, background: WHITE }}>
                    <div style={{ display: "flex", width: `${Math.min(100, v)}%`, background: INK }} />
                  </div>
                </div>
              ))}
              </div>
            </Abs>,
          );
        }
        return <>{out}</>;
      },
    });
  }

  // Territoire : case large, cercle magique de la Guilde déployé, personnage tramé au centre.
  if (m.domaine) {
    const p: Pw = { kind: "Extension du territoire", ...m.domaine };
    const tw = CW * 0.46;
    const ns = fitSize(p.nom, FILE.impact, { max: 52 * k, min: 28, width: tw - 30, lines: 2, upper: true });
    const need = 90 * k + ns * 2.1 + (p.sens ? blockHeight(`« ${p.sens} »`, FILE.serifItalic, 21 * k, tw - 30, 1.3) + 10 : 0) + narrH(p.effet, tw, 20 * k) + 40 * k;
    strips.push({
      key: "domaine", min: Math.max(avail * 0.34, need), grow: 1, sfx: "Gogogo…",
      render: async (y, h) => {
        const c = quad(X, y, CW, h);
        const ring = Math.min(c.h * 1.3, c.w * 0.75);
        const circle = await rasterized(circleUri(m.rank, m.id, INK, 1.6), ring * scale, ring * scale, true);
        const artW = CW * 0.42;
        const art = quad(X + CW - artW, y, artW, h, { tl: -40 * k });
        const img = await toned(art.w, art.h, 1.1);
        const tone = await rasterized(toneUri(c.w, c.h, INK, { step: 9, max: 0.3, fade: "radial" }), c.w * scale, c.h * scale, true);
        return (
          <>
            <Panel c={c}>
              <Fill src={tone} c={c} />
              <img src={circle} width={ring} height={ring} style={{ position: "absolute", left: c.w * 0.56 - ring / 2, top: (c.h - ring) / 2, opacity: 0.85 }} />
            </Panel>
            <Panel c={art}><Fill src={img} c={art} /></Panel>
            <img src={polyUri(art.w + 8, art.h, art.pts.map(([px, py]) => [px + 4, py] as Pt), "none", INK, 6)} width={art.w + 8} height={art.h} style={{ position: "absolute", left: art.x - 4, top: art.y }} />
            <Border c={c} />
            <Abs x={c.x + 24} y={c.y + 22 * k} w={tw} style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ display: "flex", padding: "3px 10px", background: INK }}>{label(p.kind, PAPER, 17)}</span>
              <span style={{ fontFamily: F.impact, fontSize: ns, lineHeight: 1.02, color: INK, textTransform: "uppercase", marginTop: 10, padding: "0 8px", background: "rgba(255,253,248,.9)" }}>{p.nom}</span>
              {p.sens && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 21 * k, lineHeight: 1.3, color: INK, marginTop: 8, padding: "0 8px", background: "rgba(255,253,248,.9)" }}>{`« ${p.sens} »`}</span>}
            </Abs>
            <Narr x={c.x + 24} y={c.y + c.h - narrH(p.effet, tw, 20 * k) - 22 * k} w={tw} size={20 * k}>{p.effet}</Narr>
          </>
        );
      },
    });
  }

  // ── Bonus : palmarès et œuvre préférée (page de databook) ───────────────────────────
  const awards = m.awards.slice(0, 5);
  const fav = b.works.find((w) => w.cover) ?? b.works[0] ?? null;
  if (awards.length || fav) {
    const parts = [awards.length ? 0.56 : 0, fav ? 0.44 : 0].filter(Boolean);
    const tot = parts.reduce((a, v) => a + v, 0);
    const aw = (parts[0] / tot) * (CW - G) - 48;
    const awH = 80 * k + awards.reduce((s, a) => s + blockHeight(awardLine(a), FILE.uiBold, 24 * k, aw - 40, 1.12) + (a.description ? blockHeight(a.description, FILE.body, 17 * k, aw - 40, 1.3) : 0) + 16 * k, 0);
    strips.push({
      key: "bonus", min: Math.max(awards.length ? awH : 0, fav ? 280 * k : 0, 220 * k), grow: 0.5,
      render: async (y, h) => {
        const out: ReactNode[] = [];
        let x = X;
        if (awards.length) {
          const w = (parts[0] / tot) * (CW - G);
          const c = quad(x, y, w, h, fav ? { tr: SL / 2, br: -SL / 2 } : {});
          x += w + G;
          // Peu de distinctions : le lettrage grandit pour habiter la case (jamais de case vide),
          // sur des lignes de vitesse qui partent du coin, comme une remise de prix.
          const fits = (f: number) => 60 * k + 12 * k * f + awards.reduce((s2, a) => s2 + 8 + blockHeight(awardLine(a), FILE.uiBold, 24 * k * f, aw - 40, 1.12) + (a.description ? blockHeight(a.description, FILE.body, 17 * k * Math.min(f, 1.3), aw - 40, 1.3) : 0) + 14 * k * f, 0) <= h - 40 * k;
          let f = 1.7;
          while (f > 1 && !fits(f)) f -= 0.05;
          const rays = await rasterized(speedUri(c.w, c.h, c.w * 0.92, c.h * 0.9, { n: 110, inner: 0.34, seed: m.id + 11 }), c.w * scale, c.h * scale, true);
          out.push(
            <Panel key="a" c={c}><img src={rays} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0, opacity: 0.32 }} /></Panel>,
            <Border key="ab" c={c} />,
            <Abs key="at" x={c.x + 22} y={c.y + 20 * k} w={aw} h={h - 40 * k} style={{ flexDirection: "column" }}>
              <span style={{ display: "flex", alignSelf: "flex-start", padding: "2px 10px", background: INK, color: PAPER, fontFamily: F.impact, fontSize: 30 * k, textTransform: "uppercase", marginBottom: 12 * k * f }}>Palmarès</span>
              {awards.map((a, j) => (
                <div key={j} style={{ display: "flex", flexDirection: "column", marginBottom: 14 * k * f, paddingLeft: 14, borderLeft: `${Math.round(6 * f)}px solid ${accent}`, background: "rgba(255,253,248,.88)", padding: `4px 8px 4px 14px`, alignSelf: "flex-start", transform: `rotate(${j % 2 ? 1 : -1.2}deg)` }}>
                  <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 24 * k * f, lineHeight: 1.12, color: INK }}>{awardLine(a)}</span>
                  {a.description && <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 17 * k * Math.min(f, 1.3), lineHeight: 1.3, color: "rgba(13,12,16,.75)" }}>{a.description}</span>}
                </div>
              ))}
            </Abs>,
          );
        }
        if (fav) {
          const c = quad(x, y, X + CW - x, h, awards.length ? { tl: SL / 2, bl: -SL / 2 } : {});
          const tone = await rasterized(toneUri(c.w, c.h, INK, { step: 10, max: 0.13, fade: "radial" }), c.w * scale, c.h * scale, true);
          const box = fav.cover ? fitLogo(fav.cover, Math.round(c.w * 0.46), Math.min(c.h - 50, 320 * k)) : { w: 0, h: 0 };
          const tx = c.x + (fav.cover ? box.w + 56 : 28), tw = c.x + c.w - tx - 20;
          out.push(
            <Panel key="f" c={c}><Fill src={tone} c={c} /></Panel>,
            <Border key="fb" c={c} />,
            fav.cover ? <img key="fc" src={fav.cover.src} width={box.w} height={box.h} style={{ position: "absolute", left: c.x + SL / 2 + 16, top: c.y + (c.h - box.h) / 2, border: `4px solid ${INK}`, boxShadow: `6px 6px 0 ${INK}`, transform: "rotate(-3deg)" }} /> : null,
            <Abs key="ft" x={tx} y={c.y + 24 * k} w={tw} style={{ flexDirection: "column" }}>
              <span style={{ display: "flex", alignSelf: "flex-start", padding: "3px 10px", background: INK }}>{label(fav.kind === "MANGA" ? "Manga préféré" : "Anime préféré", PAPER)}</span>
              <span style={{ fontFamily: F.impact, fontSize: fitSize(fav.title, FILE.impact, { max: 38 * k, min: 20, width: tw, lines: 4, upper: true }), lineHeight: 1.04, color: INK, textTransform: "uppercase", marginTop: 10, padding: "2px 6px", background: "rgba(255,253,248,.9)" }}>{fav.title}</span>
            </Abs>,
          );
        }
        return <>{out}</>;
      },
    });
  }

  // Case de fin : cercle magique de la Guilde et marque du grade, sur lignes de vitesse.
  const closingPanel = async (y: number, h: number) => {
    const c = quad(X, y, CW, h);
    const speed = await rasterized(speedUri(c.w, c.h, c.w / 2, c.h / 2, { n: 160, inner: 0.22, seed: m.id + 9 }), c.w * scale, c.h * scale, true);
    const ring = Math.min(c.h - 40, 260 * k);
    const glyph = glyphUri(m.rank, accent);
    return (
      <>
        <Panel c={c}><Fill src={speed} c={c} /></Panel>
        <Border c={c} />
        <Abs x={c.x + (c.w - ring) / 2} y={c.y + (c.h - ring) / 2} w={ring} h={ring} style={{ borderRadius: ring, background: INK, border: `6px solid ${accent}`, alignItems: "center", justifyContent: "center" }}>
          {glyph && <img src={glyph} width={ring * 0.56} height={ring * 0.56} />}
        </Abs>
        <Narr x={c.x + 24} y={c.y + c.h - 76 * k} w={340 * k} size={21 * k}>{`Fin du chapitre ${b.no}.`}</Narr>
      </>
    );
  };

  // ── Répartition en planches : la planche d'ouverture seule, puis les bandes entières ──
  const groups: Strip[][] = [];
  let used = 0;
  for (const s of strips) {
    const g = groups[groups.length - 1];
    const add = (g?.length ? G * 2.2 : 0) + s.min;
    if (!g || s.full || g[0].full || used + add > avail) { groups.push([s]); used = s.min; }
    else { g.push(s); used += add; }
  }
  const total = groups.length;
  const pages: Page[] = [];
  for (let gi = 0; gi < total; gi++) {
    const g = groups[gi];
    const gaps = G * 2.2 * (g.length - 1);
    let extra = Math.max(0, avail - gaps - g.reduce((a, s) => a + s.min, 0));
    const hs = g.map((s) => s.min);
    for (let pass = 0; pass < 3 && extra > 1; pass++) {
      const open = g.map((s, i) => (s.full ? 0 : s.min * 1.45) - hs[i]);
      const gs = g.reduce((a, s, i) => a + (open[i] > 0 ? s.grow : 0), 0);
      if (!gs) break;
      let u = 0;
      g.forEach((s, i) => { if (open[i] > 0) { const d = Math.min(open[i], (extra * s.grow) / gs); hs[i] += d; u += d; } });
      extra -= u;
    }
    const closing = extra >= 200 * k ? extra - G * 2.2 : 0;
    if (!closing) hs[hs.length - 1] += extra;
    let y = top;
    const nodes: ReactNode[] = [];
    const sfx: ReactNode[] = [];
    for (let si = 0; si < g.length; si++) {
      const s = g[si];
      const h = Math.round(hs[si]);
      nodes.push(<div key={s.key} style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H }}>{await s.render(y, h)}</div>);
      // Onomatopée lettrée à cheval sur la gouttière (jamais en bas de planche).
      if (s.sfx && (si < g.length - 1 || closing)) {
        const fs = 66 * k;
        sfx.push(
          <Abs key={`sfx${si}`} x={si % 2 ? X + 30 : W - M - 330 * k} y={y + h - fs * 0.6} style={{ transform: `rotate(${si % 2 ? 7 : -8}deg) skewX(-8deg)`, fontFamily: F.impact, fontSize: fs, lineHeight: 1, color: si % 2 ? accent : WHITE, WebkitTextStroke: `${Math.round(fs / 10)}px ${INK}`, textTransform: "uppercase", letterSpacing: 3 }}>{s.sfx}</Abs>,
        );
      }
      y += h + G * 2.2;
    }
    const last = gi === total - 1;
    if (closing) nodes.push(<div key="end" style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H }}>{await closingPanel(y, closing)}</div>);
    pages.push({
      node: (
        <div style={{ display: "flex", position: "relative", width: W, height: H, background: WHITE }}>
          <Abs x={X} y={M - 6} w={CW} h={40 * k} style={{ alignItems: "center", justifyContent: "space-between", fontFamily: F.ui, fontWeight: 900, fontSize: 17 * k, letterSpacing: 3, color: INK, textTransform: "uppercase" }}>
            <span>{gi === 0 ? "" : `Guilde Otaku · ${nameMain}`}</span>
            <span>{gi === 0 ? `Guilde Otaku · ${nameMain} · Planche 1/${total}` : `Planche ${gi + 1}/${total}`}</span>
          </Abs>
          {nodes}
          {sfx}
          <Abs x={X} y={H - M - foot + 14} w={CW} h={foot - 14} style={{ alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 22 * k, letterSpacing: 1.5, color: INK, textTransform: "uppercase" }}>{last ? "Fin du chapitre" : "À suivre…"}</span>
            <span style={{ display: "flex", padding: "6px 12px", border: `3px solid ${HANKO}`, color: HANKO, fontFamily: F.ui, fontWeight: 900, fontSize: 18 * k, letterSpacing: 2, textTransform: "uppercase", transform: "rotate(-4deg)" }}>{`Guilde Otaku · N°${b.no}`}</span>
          </Abs>
        </div>
      ),
    });
  }
  return pages;
}

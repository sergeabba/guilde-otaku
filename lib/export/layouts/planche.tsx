/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Planche : page de manga (références : planche Fairy Tail, découpage shōnen, vue Planche du
// site). Même découpage que MemberPlanche : bande d'ouverture (personnage qui sort de sa case,
// bulle), bande oblique (autre portrait, fiche de combat, coup spécial), bande oblique inverse
// (bankai, territoire), bande finale (palmarès, œuvre préférée). Les bandes sont empilées
// feuillet par feuillet sans jamais être coupées ; les cases sans données disparaissent.
import type { ReactNode } from "react";
import type { ExportBundle } from "../bundle";
import type { ExportFormat } from "../options";
import { FORMAT_SIZE } from "../options";
import { HANKO, INK, PAPER, actionLinesUri, balloonUri, glyphUri, rasterized, speedUri, svgUri, toneUri } from "../visuals";
import { Abs, F, FILE, Lame, awardLine, fitLogo, mix, onAccent, splitName, type Page } from "./kit";
import { blockHeight, fitBlock, fitSize, lineCount } from "../measure";

type Pt = [number, number];
type Cell = { x: number; y: number; w: number; h: number; pts: Pt[]; inset: number };
/** Zone de texte sûre d'une case (entre ses bords, obliques compris). */
const safe = (c: Cell, pad = 20) => { const l = Math.max(c.pts[0][0], c.pts[3][0]), r = Math.min(c.pts[1][0], c.pts[2][0]); return { x: c.x + l + pad, w: r - l - 2 * pad }; };
interface Strip { key: string; min: number; grow: number; render: (y: number, h: number) => Promise<ReactNode>; sfx?: string }

const WHITE = "#fffdf8";
const polyUri = (w: number, h: number, pts: Pt[], fill: string, stroke?: string, sw = 0) =>
  svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter"` : ""}/></svg>`);

export async function planche(b: ExportBundle, format: ExportFormat, scale: number): Promise<Page[]> {
  const { w: W, h: H } = FORMAT_SIZE[format];
  const { m, accent } = b;
  const a4 = format === "a4", story = format === "story";
  const k = a4 ? 1.08 : story ? 1.04 : 0.96;
  const M = a4 ? 70 : 44;            // marge de page
  const G = Math.round(16 * k);      // gouttière
  const top = M + 40 * k, foot = 56 * k;
  const X = M, CW = W - 2 * M;
  const { main: nameMain, sub } = splitName(m.name);
  const alias = sub ?? m.alias;
  const deep = mix(accent, INK, 0.55);

  /** Cases d'une bande : largeurs relatives, gouttières inclinées de `slant` px. */
  const cells = (y: number, h: number, parts: number[], slant: number): Cell[] => {
    const tot = parts.reduce((a, v) => a + v, 0), usable = CW - G * (parts.length - 1);
    const out: Cell[] = [];
    let acc = 0;
    for (let i = 0; i < parts.length; i++) {
      const l = X + acc + i * G, r = l + (parts[i] / tot) * usable;
      acc += (parts[i] / tot) * usable;
      const lt = i === 0 ? l : l + slant / 2, lb = i === 0 ? l : l - slant / 2;
      const rt = i === parts.length - 1 ? r : r + slant / 2, rb = i === parts.length - 1 ? r : r - slant / 2;
      const x0 = Math.min(lt, lb), x1 = Math.max(rt, rb);
      out.push({ x: x0, y, w: x1 - x0, h, pts: [[lt - x0, 0], [rt - x0, 0], [rb - x0, h], [lb - x0, h]], inset: Math.abs(slant) / 2 });
    }
    return out;
  };
  const Panel = ({ c, bg = WHITE, children }: { c: Cell; bg?: string; children?: ReactNode }) => (
    <>
      <Abs x={c.x} y={c.y} w={c.w} h={c.h} style={{ background: bg, maskImage: `url(${polyUri(c.w, c.h, c.pts, "#fff")})`, maskSize: `${c.w}px ${c.h}px`, maskRepeat: "no-repeat" }}>{children}</Abs>
    </>
  );
  const Border = ({ c }: { c: Cell }) => {
    const p = 4, pts = c.pts.map(([x, y]) => [x + p, y + p] as Pt);
    return <img src={polyUri(c.w + 2 * p, c.h + 2 * p, pts, "none", INK, 5 * 1)} width={c.w + 2 * p} height={c.h + 2 * p} style={{ position: "absolute", left: c.x - p, top: c.y - p }} />;
  };
  const kindLabel = (t: string, color = INK) => <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 16 * k, letterSpacing: 2.5, color, textTransform: "uppercase" }}>{t}</span>;

  // ── Bande 1 : ouverture ─────────────────────────────────────────────────────────
  const useCut = b.hasCut && b.main === "anime";
  const cut = useCut ? await b.cut(Math.round(CW * 0.62 * scale)) : null;
  const heroPart = story ? 0.6 : 0.62;
  const bioText = m.bio.trim();
  const cap = [m.birthday && `Anniversaire : ${m.birthday}`, m.country].filter(Boolean).join(" · ");
  const strips: Strip[] = [];
  strips.push({
    key: "s1", min: (story ? 760 : a4 ? 700 : 560) * k, grow: 3,
    render: async (y, h) => {
      const [hc, bc] = cells(y, h, [heroPart, 1 - heroPart], 0);
      const speed = await rasterized(speedUri(hc.w, hc.h, hc.w * 0.5, hc.h * 0.38, { n: 150, inner: 0.3, seed: m.id }), hc.w * scale, hc.h * scale, true);
      const tone = await rasterized(toneUri(hc.w, hc.h, accent, { step: 12, max: 0.45, fade: "radial" }), hc.w * scale, hc.h * scale, true);
      const photo = cut ? null : await b.photo(b.main, hc.w, hc.h, scale);
      // Bulle : la biographie entière si elle tient, sinon la première phrase (la Fiche a tout).
      const bw = bc.w - 28, bh = Math.min(bc.h * 0.62, bc.h - 120 * k);
      const tw = bw * 0.7, th = bh * 0.64;
      let text = bioText || "…";
      let size = fitBlock(text, FILE.uiBold, { max: 30 * k, min: 17, width: tw, height: th, lh: 1.16 });
      if (lineCount(text, FILE.uiBold, size, tw * 0.96) * size * 1.16 > th && m.lede) { text = m.lede; size = fitBlock(text, FILE.uiBold, { max: 30 * k, min: 17, width: tw, height: th, lh: 1.16 }); }
      const bubble = balloonUri(bw, bh, { x: -30, y: bh * 0.82 });
      const btone = await rasterized(toneUri(bc.w, bc.h, INK, { step: 10, max: 0.22, fade: "down" }), bc.w * scale, bc.h * scale, true);
      // Détourage : posé au bas de la case, la tête sort par le haut (au-dessus de la bordure).
      let cutEl: ReactNode = null;
      if (cut) {
        const r = cut.w / cut.h;
        let ch = hc.h * 1.08, cw = ch * r;
        if (cw > hc.w * 1.05) { cw = hc.w * 1.05; ch = cw / r; }
        cutEl = <img src={cut.src} width={cw} height={ch} style={{ position: "absolute", left: hc.x + (hc.w - cw) / 2, top: hc.y + hc.h - ch - 5, width: cw, height: ch }} />;
      }
      const nameSize = fitSize(nameMain, FILE.impact, { max: (story ? 74 : 86) * k, min: 40, width: hc.w - 60, lines: 2, upper: true });
      const nameLines = lineCount(nameMain.toUpperCase(), FILE.impact, nameSize, (hc.w - 60) * 0.97);
      const originFit = b.origin ? fitLogo(b.origin.logo, 220 * k, 70 * k) : null;
      const glyph = glyphUri(m.rank, accent);
      return (
        <>
          <Panel c={hc} bg={WHITE}>
            {photo ? <img src={photo.src} width={hc.w} height={hc.h} style={{ position: "absolute", left: 0, top: 0 }} /> : (
              <>
                <img src={tone} width={hc.w} height={hc.h} style={{ position: "absolute", left: 0, top: 0, opacity: 0.8 }} />
                <img src={speed} width={hc.w} height={hc.h} style={{ position: "absolute", left: 0, top: 0 }} />
              </>
            )}
          </Panel>
          <Panel c={bc} bg={WHITE}>
            <img src={btone} width={bc.w} height={bc.h} style={{ position: "absolute", left: 0, top: 0 }} />
          </Panel>
          <Border c={hc} />
          <Border c={bc} />
          {cutEl}
          {/* Chapitre et logo de l'œuvre, en haut de la case */}
          <Abs x={hc.x + 18} y={hc.y + 18} style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <Lame size={22 * k} bg={INK} color={PAPER}>{`Chapitre ${b.no}`}</Lame>
          </Abs>
          {b.origin && originFit && (
            <Abs x={hc.x + hc.w - originFit.w - 34} y={hc.y + 16} w={originFit.w + 20} h={originFit.h + 16} style={{ background: INK, border: `3px solid ${WHITE}`, alignItems: "center", justifyContent: "center" }}>
              <img src={b.origin.logo.src} width={originFit.w} height={originFit.h} />
            </Abs>
          )}
          {/* Nom : cartouche d'encre en bas de la case */}
          <Abs x={hc.x + 18} y={hc.y + hc.h - nameLines * nameSize * 0.96 - 92 * k} w={hc.w - 36} style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <div style={{ display: "flex", width: 46 * k, height: 46 * k, borderRadius: 30, background: INK, border: `3px solid ${accent}`, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                {glyph && <img src={glyph} width={30 * k} height={30 * k} />}
              </div>
              <Lame size={22 * k} bg={accent} color={onAccent(accent)} shadow={INK}>{m.romaji ? `${m.rank} · ${m.romaji}` : m.rank}</Lame>
            </div>
            <span style={{ fontFamily: F.impact, fontSize: nameSize, lineHeight: 0.96, color: "#fff", textTransform: "uppercase", WebkitTextStroke: `${Math.round(nameSize / 14)}px ${INK}`, letterSpacing: 0.5 }}>{nameMain}</span>
            {alias && <span style={{ display: "flex", marginTop: 6, padding: "2px 10px", background: INK, fontFamily: F.serif, fontStyle: "italic", fontSize: 24 * k, color: PAPER }}>{`« ${alias} »`}</span>}
          </Abs>
          {/* Bulle (texte réel posé dans l'ellipse) */}
          <img src={bubble} width={bw} height={bh} style={{ position: "absolute", left: bc.x + 20, top: bc.y + 24 * k }} />
          <Abs x={bc.x + 20 + (bw - tw) / 2} y={bc.y + 24 * k + (bh - th) / 2} w={tw} h={th} style={{ alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: F.ui, fontWeight: 700, fontSize: size, lineHeight: 1.16, color: INK }}>{text}</Abs>
          {cap && (
            <Abs x={bc.x + 16} y={bc.y + bc.h - 80 * k} w={bc.w - 32} style={{ padding: `${10 * k}px 14px`, background: WHITE, border: `3px solid ${INK}`, fontFamily: F.serif, fontStyle: "italic", fontSize: 19 * k, lineHeight: 1.25, color: INK }}>{cap}</Abs>
          )}
        </>
      );
    },
  });

  // ── Bande 2 : autre portrait, fiche de combat, coup spécial ─────────────────────
  const stats = m.stats ? ([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as [string, number][]) : null;
  const special = m.special;
  if (b.second || stats || special) {
    const parts: { kind: "real" | "stats" | "special"; f: number }[] = [];
    if (b.second) parts.push({ kind: "real", f: 0.3 });
    if (stats) parts.push({ kind: "stats", f: 0.32 });
    if (special) parts.push({ kind: "special", f: 0.38 });
    const slant = 70 * k;
    const specW = special ? (parts.find((p) => p.kind === "special")!.f / parts.reduce((a, p) => a + p.f, 0)) * CW - slant - 40 : 0;
    const specH = special ? 30 * k + fitSize(special.name, FILE.uiBlackItalic, { max: 38 * k, min: 24, width: specW, upper: true, lines: 2 }) * 2.1 + blockHeight(special.effect, FILE.body, 19 * k, specW, 1.36) + 50 : 0;
    strips.push({
      key: "s2", min: Math.max(300 * k, specH), grow: 1, sfx: special ? "Baam !" : undefined,
      render: async (y, h) => {
        const cs = cells(y, h, parts.map((p) => p.f), slant);
        const out: ReactNode[] = [];
        for (let i = 0; i < parts.length; i++) {
          const c = cs[i], p = parts[i];
          const { x: ix, w: iw } = safe(c);
          if (p.kind === "real") {
            const ph = await b.photo(b.second!, c.w, c.h, scale);
            out.push(
              <Panel key="r" c={c}><img src={ph.src} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} /></Panel>,
              <Abs key="rb" x={ix - 6} y={c.y + 14} style={{ padding: `${6 * k}px 12px`, background: WHITE, border: `3px solid ${INK}`, fontFamily: F.serif, fontStyle: "italic", fontSize: 19 * k, color: INK }}>{b.second === "real" ? "Dans la vraie vie…" : "Version anime…"}</Abs>,
            );
          } else if (p.kind === "stats") {
            out.push(
              <Panel key="s" c={c} bg={WHITE} />,
              <Abs key="st" x={ix} y={c.y + 26 * k} w={iw} style={{ flexDirection: "column" }}>
                <span style={{ fontFamily: F.impact, fontSize: 34 * k, color: INK, textTransform: "uppercase", marginBottom: 14 * k }}>Fiche de combat</span>
                {stats!.map(([t, v]) => (
                  <div key={t} style={{ display: "flex", flexDirection: "column", marginBottom: 12 * k }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                      {kindLabel(t)}
                      <span style={{ fontFamily: F.impact, fontSize: 30 * k, lineHeight: 1, color: INK }}>{v}</span>
                    </div>
                    <div style={{ display: "flex", height: 14 * k, border: `3px solid ${INK}`, marginTop: 4, background: WHITE }}>
                      <div style={{ display: "flex", width: `${Math.min(100, v)}%`, background: accent, borderRight: `3px solid ${INK}` }} />
                    </div>
                  </div>
                ))}
              </Abs>,
            );
          } else {
            const lines = await rasterized(actionLinesUri(c.w, c.h, -14, "rgba(13,12,16,.16)", m.id), c.w * scale, c.h * scale, true);
            const ns = fitSize(special!.name, FILE.uiBlackItalic, { max: 38 * k, min: 24, width: iw, upper: true, lines: 2 });
            out.push(
              <Panel key="p" c={c} bg={WHITE}><img src={lines} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} /></Panel>,
              <Abs key="pt" x={ix} y={c.y + 24 * k} w={iw} style={{ flexDirection: "column" }}>
                {kindLabel("Coup spécial", deep)}
                <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: ns, lineHeight: 1.02, color: INK, textTransform: "uppercase", marginTop: 6 }}>{special!.name}</span>
                <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 19 * k, lineHeight: 1.36, color: INK, marginTop: 10, padding: "8px 12px", background: WHITE, border: `2.5px solid ${INK}` }}>{special!.effect}</span>
              </Abs>,
            );
          }
        }
        return <>{out}{cs.map((c, i) => <Border key={`b${i}`} c={c} />)}</>;
      },
    });
  }

  // ── Bande 3 : bankai et territoire (gouttière inverse) ───────────────────────────
  const pw: { kind: string; nom: string; sens: string; effet: string }[] = [];
  if (m.bankai) pw.push({ kind: "Bankai", ...m.bankai });
  if (m.domaine) pw.push({ kind: "Extension du territoire", ...m.domaine });
  if (pw.length) {
    const slant = -70 * k;
    const iw = (CW - G) / pw.length - Math.abs(slant) - 40;
    const need = Math.max(...pw.map((p) => 30 * k + fitSize(p.nom, FILE.impact, { max: 44 * k, min: 26, width: iw, upper: true, lines: 2 }) * 2.05 + blockHeight(`« ${p.sens} »`, FILE.serifItalic, 20 * k, iw, 1.35) + blockHeight(p.effet, FILE.body, 19 * k, iw, 1.38) + 70));
    strips.push({
      key: "s3", min: Math.max(320 * k, need), grow: 1, sfx: "Ban… kai !",
      render: async (y, h) => {
        const cs = cells(y, h, pw.map(() => 1), slant);
        const out: ReactNode[] = [];
        for (let i = 0; i < pw.length; i++) {
          const c = cs[i], p = pw[i], dark = i === 0;
          const { x: ix, w } = safe(c);
          const bg = dark
            ? await rasterized(speedUri(c.w, c.h, c.w * 0.85, c.h * 0.2, { color: "rgba(255,253,248,.2)", n: 110, inner: 0.15, seed: m.id + 3 }), c.w * scale, c.h * scale, true)
            : await rasterized(toneUri(c.w, c.h, INK, { step: 9, max: 0.16, fade: "down" }), c.w * scale, c.h * scale, true);
          const ns = fitSize(p.nom, FILE.impact, { max: 44 * k, min: 26, width: w, upper: true, lines: 2 });
          const fg = dark ? PAPER : INK;
          out.push(
            <Panel key={`p${i}`} c={c} bg={dark ? INK : WHITE}><img src={bg} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} /></Panel>,
            <Abs key={`t${i}`} x={ix} y={c.y + 24 * k} w={w} style={{ flexDirection: "column" }}>
              {kindLabel(p.kind, dark ? accent : deep)}
              <span style={{ fontFamily: F.impact, fontSize: ns, lineHeight: 1.02, color: fg, textTransform: "uppercase", marginTop: 6 }}>{p.nom}</span>
              {p.sens && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 20 * k, lineHeight: 1.35, color: dark ? "rgba(244,239,228,.8)" : INK, marginTop: 6 }}>{`« ${p.sens} »`}</span>}
              <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 19 * k, lineHeight: 1.38, color: INK, marginTop: 12, padding: "8px 12px", background: WHITE, border: `2.5px solid ${INK}` }}>{p.effet}</span>
            </Abs>,
          );
        }
        return <>{out}{cs.map((c, i) => <Border key={`b${i}`} c={c} />)}</>;
      },
    });
  }

  // ── Bande 4 : palmarès et œuvre préférée ─────────────────────────────────────────
  const awards = m.awards.slice(0, 4);
  const fav = b.works.find((w) => w.cover) ?? b.works[0] ?? null;
  if (awards.length || fav) {
    const parts = [awards.length ? 0.56 : 0, fav ? 0.44 : 0].filter(Boolean);
    const aw = (parts[0] / parts.reduce((a, v) => a + v, 0)) * (CW - G) - 40;
    const awH = 70 * k + awards.reduce((s, a) => s + blockHeight(awardLine(a), FILE.uiBold, 23 * k, aw - 30, 1.12) + (a.description ? blockHeight(a.description, FILE.body, 17 * k, aw - 30, 1.3) : 0) + 14 * k, 0);
    strips.push({
      key: "s4", min: Math.max(awards.length ? awH : 0, fav ? 260 * k : 0, 220 * k), grow: 0.6,
      render: async (y, h) => {
        const cs = cells(y, h, parts, 0);
        const out: ReactNode[] = [];
        let i = 0;
        if (awards.length) {
          const c = cs[i++];
          out.push(
            <Panel key="a" c={c} bg={WHITE} />,
            <Abs key="at" x={c.x + 20} y={c.y + 20 * k} w={c.w - 40} style={{ flexDirection: "column" }}>
              <span style={{ fontFamily: F.impact, fontSize: 32 * k, color: INK, textTransform: "uppercase", marginBottom: 10 * k }}>Palmarès</span>
              {awards.map((a, j) => (
                <div key={j} style={{ display: "flex", flexDirection: "column", marginBottom: 14 * k, paddingLeft: 14, borderLeft: `5px solid ${accent}` }}>
                  <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 23 * k, lineHeight: 1.12, color: INK }}>{awardLine(a)}</span>
                  {a.description && <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 17 * k, lineHeight: 1.3, color: "rgba(13,12,16,.72)" }}>{a.description}</span>}
                </div>
              ))}
            </Abs>,
          );
        }
        if (fav) {
          const c = cs[i++];
          const tone = await rasterized(toneUri(c.w, c.h, accent, { step: 11, max: 0.4, fade: "radial" }), c.w * scale, c.h * scale, true);
          const box = fav.cover ? fitLogo(fav.cover, Math.round(c.w * 0.42), Math.min(c.h - 44, 300 * k)) : { w: 0, h: 0 };
          const covH = box.h, covW = box.w;
          const tw = c.w - covW - 70;
          out.push(
            <Panel key="f" c={c} bg={WHITE}><img src={tone} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} /></Panel>,
            fav.cover ? <img key="fc" src={fav.cover.src} width={covW} height={covH} style={{ position: "absolute", left: c.x + 20, top: c.y + (c.h - covH) / 2, border: `4px solid ${INK}`, transform: "rotate(-3deg)" }} /> : null,
            <Abs key="ft" x={c.x + (fav.cover ? covW + 46 : 20)} y={c.y + 24 * k} w={fav.cover ? tw : c.w - 40} style={{ flexDirection: "column" }}>
              <span style={{ display: "flex", alignSelf: "flex-start", padding: "4px 10px", background: INK }}>{kindLabel(fav.kind === "MANGA" ? "Manga préféré" : "Anime préféré", PAPER)}</span>
              <span style={{ fontFamily: F.impact, fontSize: fitSize(fav.title, FILE.impact, { max: 40 * k, min: 22, width: fav.cover ? tw : c.w - 40, lines: 3, upper: true }), lineHeight: 1.04, color: INK, textTransform: "uppercase", marginTop: 10, padding: "4px 8px", background: "rgba(255,253,248,.85)" }}>{fav.title}</span>
            </Abs>,
          );
        }
        return <>{out}{cs.map((c, j) => <Border key={`b${j}`} c={c} />)}</>;
      },
    });
  }

  // Case de fin : cercle magique et marque du grade sur trame, signature de la Guilde.
  const closingPanel = async (y: number, h: number) => {
    const [c] = cells(y, h, [1], 0);
    const speed = await rasterized(speedUri(c.w, c.h, c.w / 2, c.h / 2, { n: 160, inner: 0.22, seed: m.id + 9 }), c.w * scale, c.h * scale, true);
    const ring = Math.min(c.h - 40, 260 * k);
    const glyph = glyphUri(m.rank, accent);
    return (
      <>
        <Panel c={c} bg={WHITE}><img src={speed} width={c.w} height={c.h} style={{ position: "absolute", left: 0, top: 0 }} /></Panel>
        <Border c={c} />
        <Abs x={c.x + (c.w - ring) / 2} y={c.y + (c.h - ring) / 2} w={ring} h={ring} style={{ borderRadius: ring, background: INK, border: `6px solid ${accent}`, alignItems: "center", justifyContent: "center" }}>
          {glyph && <img src={glyph} width={ring * 0.56} height={ring * 0.56} />}
        </Abs>
        <Abs x={c.x + 24} y={c.y + c.h - 70 * k} style={{ padding: `${8 * k}px 14px`, background: WHITE, border: `3px solid ${INK}`, fontFamily: F.serif, fontStyle: "italic", fontSize: 21 * k, color: INK }}>{`Fin du chapitre ${b.no}.`}</Abs>
      </>
    );
  };

  // ── Répartition en planches ───────────────────────────────────────────────────────
  const avail = H - top - M - foot;
  const groups: Strip[][] = [[]];
  let used = 0;
  for (const s of strips) {
    const g = groups[groups.length - 1];
    const add = (g.length ? G * 2.2 : 0) + s.min;
    if (g.length && used + add > avail) { groups.push([s]); used = s.min; }
    else { g.push(s); used += add; }
  }
  const total = groups.length;
  const pages: Page[] = [];
  for (let gi = 0; gi < total; gi++) {
    const g = groups[gi];
    const gaps = G * 2.2 * (g.length - 1);
    const minSum = g.reduce((a, s) => a + s.min, 0);
    // Chaque bande s'agrandit au plus de 60 % (la bande d'ouverture sans limite) ; s'il reste de la
    // place sur la dernière planche, une case de fin de chapitre la remplit au lieu d'étirer les cases.
    const growSum = g.reduce((a, s) => a + s.grow, 0);
    let extra = Math.max(0, avail - gaps - minSum);
    const hs = g.map((s) => s.min);
    for (let pass = 0; pass < 3 && extra > 1; pass++) {
      const open = g.map((s, i) => (s.key === "s1" ? Infinity : s.min * 1.6) - hs[i]);
      const gs = g.reduce((a, s, i) => a + (open[i] > 0 ? s.grow : 0), 0);
      if (!gs) break;
      let used2 = 0;
      g.forEach((s, i) => { if (open[i] > 0) { const d = Math.min(open[i], (extra * s.grow) / gs); hs[i] += d; used2 += d; } });
      extra -= used2;
    }
    void growSum;
    const closing = extra >= 200 * k ? extra - G * 2.2 : 0;
    if (!closing) hs[hs.length - 1] += extra;
    let y = top;
    const nodes: ReactNode[] = [];
    const sfx: ReactNode[] = [];
    for (let si = 0; si < g.length; si++) {
      const s = g[si];
      const h = Math.round(hs[si]);
      nodes.push(<div key={s.key} style={{ display: "flex", position: "absolute", left: 0, top: 0, width: W, height: H }}>{await s.render(y, h)}</div>);
      // Onomatopée à cheval sur la gouttière sous la bande (jamais en bas de planche).
      if (s.sfx && si < g.length - 1) {
        const fs = 64 * k;
        sfx.push(
          <Abs key={`sfx${si}`} x={si % 2 ? X + 30 : W - M - 360 * k} y={y + h - fs * 0.62} style={{ transform: `rotate(${si % 2 ? 6 : -7}deg)`, fontFamily: F.impact, fontSize: fs, lineHeight: 1, color: si % 2 ? accent : WHITE, WebkitTextStroke: `${Math.round(fs / 11)}px ${INK}`, textTransform: "uppercase", letterSpacing: 2 }}>{s.sfx}</Abs>,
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
            <span>{`Guilde Otaku · ${nameMain}`}</span>
            <span>{`Planche ${gi + 1}/${total}`}</span>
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

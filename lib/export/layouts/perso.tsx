/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Personnage : écran de statut de JRPG (références : p5r-statut-persona, metaphor-carte-personnage,
// metaphor-equipe). Nuit, mot géant coupé par le bord, dalle diagonale du grade semée d'étoiles,
// cercle magique, personnage qui traverse la dalle ; identité et jauges d'un côté, arts de l'autre.
// Trois compositions : wallpaper 16:9 (asymétrie gauche/droite), publication 4:5, story 9:16.
import type { ReactNode } from "react";
import type { ExportBundle } from "../bundle";
import type { ExportFormat } from "../options";
import { FORMAT_SIZE } from "../options";
import { bandUri, circleUri, svgUri, glyphUri, rasterized, starUri, toneUri, GOLD, INK, PAPER } from "../visuals";
import { Abs, F, FILE, Lame, Logo, Pic, awardLine, fitLogo, mix, onAccent, splitName, type Page } from "./kit";
import { blockHeight, fitSize, lineCount } from "../measure";

type Item = { h: number; el: (x: number, y: number) => ReactNode };
/** Panneau incliné (découpe en pixels : le moteur calcule mal les pourcentages). */
const slantPts = (w: number, h: number): [number, number][] => [[Math.round(w * 0.08), 0], [w, 0], [Math.round(w * 0.92), h], [0, h]];
/** Forme pleine dessinée en SVG (la découpe polygon du moteur est ignorée dans les arbres complexes). */
const polyUri = (w: number, h: number, pts: [number, number][], fill: string) =>
  svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polygon points="${pts.map((p) => p.join(",")).join(" ")}" fill="${fill}"/></svg>`);
function Poly({ x, y, w, h, pts, fill }: { x: number; y: number; w: number; h: number; pts: [number, number][]; fill: string }) {
  return <Pic img={polyUri(w, h, pts, fill)} x={x} y={y} w={w} h={h} />;
}

export async function perso(b: ExportBundle, format: ExportFormat, scale: number): Promise<Page[]> {
  const { w: W, h: H } = FORMAT_SIZE[format];
  const { m, accent } = b;
  const wall = format === "wall", story = format === "story";
  const k = wall ? 1 : story ? 1.08 : 0.96; // échelle typographique du format
  const night = "#0b0a12";
  const dark = mix(accent, "#000000", 0.55);
  const { main: nameMain, sub } = splitName(m.name);
  const alias = sub ?? m.alias;

  const glyph = glyphUri(m.rank, accent);

  // ── Colonne d'identité ─────────────────────────────────────────────────────────
  const idW = wall ? 560 : story ? W - 112 : 420;
  const nameSize = fitSize(nameMain, FILE.impact, { max: (wall ? 128 : story ? 132 : 104) * k, min: 46, width: idW, lines: nameMain.length > 12 ? 2 : 1, upper: true });
  const nameLines = lineCount(nameMain.toUpperCase(), FILE.impact, nameSize, idW * 0.97);
  const originFit = b.origin ? fitLogo(b.origin.logo, idW * 0.62, 64 * k) : null;

  const idItems: Item[] = [];
  idItems.push({ h: 46 * k, el: (x, y) => (
    <Abs key="no" x={x} y={y} style={{ alignItems: "flex-end" }}>
      <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 18 * k, letterSpacing: 3, color: PAPER, textTransform: "uppercase", marginRight: 12, marginBottom: 5 }}>Fiche de mage</span>
      <span style={{ fontFamily: F.impact, fontSize: 46 * k, lineHeight: 0.9, color: GOLD }}>{`N°${b.no}`}</span>
    </Abs>
  ) });
  if (b.origin && originFit) idItems.push({ h: originFit.h + 34 * k, el: (x, y) => (
    <Abs key="or" x={x} y={y + 14 * k} w={idW} style={{ flexDirection: "column" }}>
      <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 13 * k, letterSpacing: 2.5, color: "rgba(244,239,228,.62)", textTransform: "uppercase" }}>Personnage tiré de</span>
      <img src={b.origin!.logo.src} width={originFit.w} height={originFit.h} style={{ marginTop: 6 }} />
    </Abs>
  ) });
  idItems.push({ h: nameLines * nameSize * 0.98 + (alias ? 44 * k : 10), el: (x, y) => (
    <Abs key="nm" x={x} y={y + 10} w={idW} style={{ flexDirection: "column" }}>
      <span style={{ fontFamily: F.impact, fontSize: nameSize, lineHeight: 0.98, color: "#fff", textTransform: "uppercase", letterSpacing: -0.5 }}>{nameMain}</span>
      {alias && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 28 * k, color: "rgba(244,239,228,.78)", marginTop: 6 }}>{`« ${alias} »`}</span>}
    </Abs>
  ) });
  const narrow = !wall && !story;
  idItems.push({ h: (narrow ? 130 : 86) * k, el: (x, y) => (
    <Abs key="rk" x={x} y={y + 18 * k} w={idW} style={{ flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ display: "flex", width: 62 * k, height: 62 * k, borderRadius: 40, background: INK, border: `3px solid ${accent}`, alignItems: "center", justifyContent: "center", marginRight: 14 }}>
          {glyph && <img src={glyph} width={42 * k} height={42 * k} />}
        </div>
        <Lame size={30 * k} bg={accent} color={onAccent(accent)} shadow="#000">{m.rank}</Lame>
        {!narrow && m.romaji && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 26 * k, color: PAPER, marginLeft: 16 }}>{m.romaji}</span>}
        {!narrow && b.rankLogo && (() => { const f = fitLogo(b.rankLogo!, 130 * k, 44 * k); return <img src={b.rankLogo!.src} width={f.w} height={f.h} style={{ marginLeft: 18 }} />; })()}
      </div>
      {narrow && (
        <div style={{ display: "flex", alignItems: "center", marginTop: 12 }}>
          {m.romaji && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 26 * k, color: PAPER, marginRight: 16 }}>{m.romaji}</span>}
          {b.rankLogo && (() => { const f = fitLogo(b.rankLogo!, 130 * k, 40 * k); return <img src={b.rankLogo!.src} width={f.w} height={f.h} />; })()}
        </div>
      )}
    </Abs>
  ) });
  if (m.stats) idItems.push({ h: 3 * 54 * k + 18, el: (x, y) => (
    <Abs key="st" x={x} y={y + 18} w={idW} style={{ flexDirection: "column" }}>
      {(["force", "vitesse", "technique"] as const).map((key) => {
        const v = Math.max(0, Math.min(100, m.stats![key]));
        const barW = idW - 200 * k;
        return (
          <div key={key} style={{ display: "flex", alignItems: "center", height: 54 * k, borderBottom: "1.5px solid rgba(244,239,228,.14)" }}>
            <span style={{ width: 128 * k, fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 22 * k, letterSpacing: 2, color: PAPER, textTransform: "uppercase" }}>{key}</span>
            <div style={{ display: "flex", position: "relative", width: barW, height: 16 * k, background: "rgba(255,255,255,.1)", transform: "skewX(-20deg)" }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: (barW * v) / 100, height: 16 * k, background: accent }} />
              {[0.25, 0.5, 0.75].map((t) => <div key={t} style={{ position: "absolute", left: barW * t, top: 0, width: 3, height: 16 * k, background: night }} />)}
            </div>
            <span style={{ marginLeft: "auto", fontFamily: F.impact, fontSize: 52 * k, lineHeight: 1, color: "#fff" }}>{v}</span>
          </div>
        );
      })}
    </Abs>
  ) });
  const civil = [m.country && ["Pays", m.country], m.birthday && ["Anniversaire", m.birthday], ["Édition", m.edition]].filter(Boolean) as [string, string][];
  idItems.push({ h: 70 * k, el: (x, y) => (
    <Abs key="cv" x={x} y={y + 18} w={idW} style={{ alignItems: "flex-start" }}>
      {civil.map(([t, v]) => (
        <div key={t} style={{ display: "flex", flexDirection: "column", marginRight: 34 * k }}>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 14 * k, letterSpacing: 2.5, color: "rgba(244,239,228,.55)", textTransform: "uppercase" }}>{t}</span>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 28 * k, color: PAPER, textTransform: "uppercase" }}>{v}</span>
        </div>
      ))}
    </Abs>
  ) });

  // ── Arts, distinctions, univers favoris ─────────────────────────────────────────
  const sideW = wall ? 560 : story ? W - 112 : W - 112;
  const arts = [
    m.special && { kind: "Coup spécial", name: m.special.name, effect: m.special.effect },
    m.bankai && { kind: "Bankai", name: m.bankai.nom, effect: m.bankai.effet },
    m.domaine && { kind: "Extension du territoire", name: m.domaine.nom, effect: m.domaine.effet },
  ].filter((a): a is { kind: string; name: string; effect: string } => !!a);
  const effS = 21 * k, effLh = 1.3;
  const sideItems: Item[] = [];
  const head = (t: string, n?: number): Item => ({ h: 46 * k, el: (x, y) => (
    <Abs key={`h-${t}`} x={x} y={y + 8} w={sideW} style={{ alignItems: "center" }}>
      <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 26 * k, letterSpacing: 3, color: GOLD, textTransform: "uppercase" }}>{t}</span>
      {n !== undefined && <span style={{ marginLeft: 12, padding: "0 8px", background: GOLD, color: INK, fontFamily: F.impact, fontSize: 22 * k }}>{n}</span>}
      <div style={{ display: "flex", flex: 1, height: 2, background: "rgba(201,168,76,.4)", marginLeft: 14 }} />
    </Abs>
  ) });
  if (arts.length) {
    sideItems.push(head("Arts"));
    arts.forEach((a, i) => {
      const first = i === 0;
      const tw = sideW - (first ? 70 : 48);
      const eh = a.effect ? blockHeight(a.effect, first ? FILE.serifItalic : FILE.body, effS, tw, effLh) : 0;
      const h = 22 * k + 36 * k + (a.effect ? eh + 10 : 0) + (first ? 34 : 22);
      sideItems.push({ h: h + 12, el: (x, y) => first ? (
        <Abs key={a.kind} x={x - 10} y={y + 6} w={sideW + 10} h={h} style={{ flexDirection: "column", padding: "16px 30px 16px 36px", background: "#fbf6e9", transform: "rotate(-1.2deg)", boxShadow: `8px 8px 0 ${accent}` }}>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 16 * k, letterSpacing: 2.5, color: mix(accent, "#000000", 0.35), textTransform: "uppercase" }}>{a.kind}</span>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 36 * k, lineHeight: 1.05, color: INK, textTransform: "uppercase" }}>{a.name}</span>
          {a.effect && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: effS, lineHeight: effLh, color: "#2c2620", marginTop: 8 }}>{a.effect}</span>}
        </Abs>
      ) : (
        <Abs key={a.kind} x={x} y={y + 6} w={sideW} h={h} style={{ flexDirection: "column", padding: "12px 22px 12px 26px", background: "rgba(255,255,255,.05)", borderLeft: `6px solid ${accent}` }}>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 15 * k, letterSpacing: 2.5, color: accent, textTransform: "uppercase" }}>{a.kind}</span>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: 31 * k, lineHeight: 1.05, color: "#fff", textTransform: "uppercase" }}>{a.name}</span>
          {a.effect && <span style={{ fontFamily: F.body, fontSize: effS, lineHeight: effLh, color: "rgba(244,239,228,.82)", marginTop: 6 }}>{a.effect}</span>}
        </Abs>
      ) });
    });
  }
  if (m.awards.length) {
    sideItems.push(head("Distinctions", m.awards.length));
    const list = m.awards.slice(0, 4);
    sideItems.push({ h: list.length * 40 * k + 10, el: (x, y) => (
      <Abs key="aw" x={x} y={y + 4} w={sideW} style={{ flexDirection: "column" }}>
        {list.map((a, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", height: 40 * k }}>
            <img src={starUri(GOLD)} width={22 * k} height={22 * k} style={{ marginRight: 12 }} />
            <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 25 * k, color: PAPER }}>{awardLine(a)}</span>
          </div>
        ))}
        {m.awards.length > 4 && <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 20 * k, color: "rgba(244,239,228,.6)" }}>{`et ${m.awards.length - 4} autre${m.awards.length > 5 ? "s" : ""}`}</span>}
      </Abs>
    ) });
  }
  const works = b.works.filter((w) => w.cover).slice(0, wall ? 5 : 6);
  if (works.length) {
    sideItems.push(head("Univers favoris"));
    const cw = 86 * k, chh = 122 * k;
    sideItems.push({ h: chh + 16, el: (x, y) => (
      <Abs key="wk" x={x} y={y + 8} w={sideW}>
        {works.map((w, i) => (
          <img key={i} src={w.cover!.src} width={cw} height={chh} style={{ width: cw, height: chh, objectFit: "cover", marginRight: 12, border: `3px solid ${PAPER}`, transform: `rotate(${i % 2 ? 2 : -2}deg)` }} />
        ))}
      </Abs>
    ) });
  }


  const stack = (items: Item[], x: number, y: number) => { let cy = y; return items.map((it) => { const el = it.el(x, cy); cy += it.h; return el; }); };
  const total = (items: Item[]) => items.reduce((s, i) => s + i.h, 0);

  // ── Zone du personnage ──────────────────────────────────────────────────────────
  // Story : l'image prend toute la hauteur que le texte laisse (le nom chevauche son bas).
  const storyFig = Math.round(Math.max(940, Math.min(1420, H - 64 - total(sideItems) - 30 - total(idItems) + 210)));
  const fig = wall ? { x: 560, y: 0, w: 760, h: H } : story ? { x: 0, y: 0, w: W, h: storyFig } : { x: 380, y: 0, w: W - 380, h: 880 };
  const fh = fig.h;
  const bandPts: [number, number][] = wall
    ? [[800, 0], [1190, 0], [950, H], [560, H]]
    : story ? [[520, 0], [900, 0], [620, fh], [240, fh]] : [[640, 0], [960, 0], [760, 880], [440, 880]];
  const circleSize = wall ? 900 : story ? 980 : 760;
  const cc = wall ? { x: 900, y: 470 } : story ? { x: 560, y: fh * 0.45 } : { x: 700, y: 420 };
  const useCut = b.main === "anime" && b.hasCut;
  const cut = useCut ? await b.cut(fig.w * scale * 1.2) : null;
  // Sans détourage : portrait en panneau incliné, cadré par l'admin.
  const panel = wall ? { x: 610, y: 70, w: 560, h: 900 } : story ? { x: 150, y: 70, w: 780, h: fh - 170 } : { x: 420, y: 60, w: 600, h: 760 };
  const photo = useCut ? null : await b.photo(b.main, panel.w, panel.h, scale);
  const second = b.second ? await b.photo(b.second, 220, 280, scale) : null;

  const [band, circle] = await Promise.all([
    rasterized(bandUri(W, H, bandPts, accent, dark, m.id), W * scale, H * scale, true),
    rasterized(circleUri(m.rank, m.id, "rgba(255,255,255,.26)", 1.2), circleSize * scale, circleSize * scale, true),
  ]);
  const tone = await rasterized(toneUri(wall ? 760 : W, wall ? 560 : 520, accent, { step: 12, max: 0.42, fade: "radial" }), (wall ? 760 : W) * scale, (wall ? 560 : 520) * scale, true);


  // ── Placement par format ────────────────────────────────────────────────────────
  let idX: number, idY: number, sideX: number, sideY: number;
  if (wall) { idX = 70; idY = Math.max(56, (H - total(idItems)) / 2 - 10); sideX = 1290; sideY = Math.max(56, (H - total(sideItems)) / 2); }
  else if (story) { idX = 56; idY = 0; sideX = 56; sideY = 0; }
  else { idX = 56; idY = 56; sideX = 56; sideY = 0; }

  // Story et publication : identité en haut (sur la nuit), arts en bas sous la coupe de la dalle.
  let lower: ReactNode = null;
  if (!wall) {
    const idTotal = total(idItems);
    if (story) {
      // Nom et grade sur le bas de l'image, statistiques et arts dessous.
      idY = fh - 210;
      sideY = idY + idTotal + 30;
    } else {
      sideY = Math.max(880, idY + idTotal + 24);
    }
    // Les arts trop longs pour la place sont raccourcis à leur nom (effet seulement pour le premier).
    while (total(sideItems) > H - sideY - 70 && sideItems.length > 1) sideItems.pop();
    lower = (
      <Poly x={0} y={sideY - 40} w={W} h={H - sideY + 40} fill={night} pts={[[0, 40], [W, 0], [W, H - sideY + 40], [0, H - sideY + 40]]} />
    );
  }

  const figImg = cut ? (() => {
    const r = cut.w / cut.h;
    let ch = fig.h * (wall ? 1.02 : 1.0), cw = ch * r;
    if (cw > fig.w * 1.25) { cw = fig.w * 1.25; ch = cw / r; }
    const left = fig.x + (fig.w - cw) / 2, top = fig.y + fig.h - ch;
    return <img src={cut.src} width={cw} height={ch} style={{ position: "absolute", left, top: Math.max(top, fig.y - ch * 0.02), width: cw, height: ch }} />;
  })() : photo ? (
    <>
      <Poly x={panel.x + 14} y={panel.y + 14} w={panel.w} h={panel.h} fill={accent} pts={slantPts(panel.w, panel.h)} />
      <Poly x={panel.x - 6} y={panel.y - 6} w={panel.w + 12} h={panel.h + 12} fill={PAPER} pts={slantPts(panel.w + 12, panel.h + 12)} />
      <img src={photo.src} width={panel.w} height={panel.h} style={{ position: "absolute", left: panel.x, top: panel.y, width: panel.w, height: panel.h, maskImage: `url(${polyUri(panel.w, panel.h, slantPts(panel.w, panel.h), "#fff")})`, maskSize: `${panel.w}px ${panel.h}px` }} />
    </>
  ) : null;

  const secondEl = second ? (() => {
    const p = wall ? { x: 690, y: 700 } : story ? { x: W - 290, y: Math.max(300, fh - 560) } : { x: W - 270, y: 540 };
    return (
      <Abs x={p.x} y={p.y} w={236} h={300} style={{ flexDirection: "column", transform: "rotate(4deg)" }}>
        <div style={{ display: "flex", padding: 8, background: PAPER, boxShadow: `8px 8px 0 ${accent}` }}>
          <img src={second.src} width={220} height={280} />
        </div>
        <div style={{ position: "absolute", left: -18, top: -16, display: "flex" }}><Lame size={24} bg={INK}>{b.second === "real" ? "Réel" : "Anime"}</Lame></div>
      </Abs>
    );
  })() : null;

  const word = (m.first || nameMain).toUpperCase();
  const wordSize = wall ? 430 : story ? 360 : 330;
  const page = (
    <div style={{ display: "flex", position: "relative", width: W, height: H, background: night }}>
      <Pic img={tone} x={wall ? 300 : -200} y={wall ? H - 420 : (story ? fh - 420 : 520)} w={wall ? 760 : W} h={wall ? 560 : 520} style={{ opacity: 0.35 }} />
      <Abs x={wall ? -30 : -24} y={-wordSize * 0.32} style={{ fontFamily: F.impact, fontSize: wordSize, lineHeight: 1, color: "rgba(244,239,228,.035)", WebkitTextStroke: "3px rgba(244,239,228,.2)", whiteSpace: "nowrap", letterSpacing: 4 }}>{word}</Abs>
      <Pic img={band} x={0} y={0} w={W} h={H} />
      <Pic img={circle} x={cc.x - circleSize / 2} y={cc.y - circleSize / 2} w={circleSize} h={circleSize} style={{ transform: `rotate(${(m.id * 37) % 360}deg)` }} />
      {figImg}
      {secondEl}
      {lower}
      {!wall && (() => {
        const ph = total(idItems) + 60, pw = story ? W : 560;
        return <Poly x={0} y={idY - 34} w={pw} h={ph} fill="rgba(11,10,18,.88)" pts={story ? [[0, 34], [pw, 0], [pw, ph], [0, ph]] : [[0, 0], [pw, 0], [pw - 90, ph], [0, ph]]} />;
      })()}
      {stack(idItems, idX, idY)}
      {stack(sideItems, sideX, sideY)}
      <Abs x={wall ? 70 : 56} y={H - 52} w={W - (wall ? 140 : 112)} style={{ justifyContent: "space-between", alignItems: "center", fontFamily: F.ui, fontWeight: 900, fontSize: 17 * k, letterSpacing: 3.5, color: "rgba(244,239,228,.5)", textTransform: "uppercase" }}>
        <span>Guilde Otaku</span>
        <span>{`Écran de statut · ${b.main === "anime" ? "Anime" : "Réel"}${b.second ? " et réel" : ""}`}</span>
      </Abs>
    </div>
  );
  return [{ node: page }];
}

// Logo de série dans un cadre de hauteur fixe (réexport pour d'autres compositions).
export { Logo };

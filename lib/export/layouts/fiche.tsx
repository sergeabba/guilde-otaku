/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Fiche : dossier officiel des archives de la Guilde (références : dossier Fairy Tail, fiches de
// recensement, registres scellés). Papier vieilli, en-tête du registre, photos fixées au ruban,
// tampon d'archives, champs d'état civil, puis sections numérotées qui coulent de feuillet en
// feuillet (rien n'est coupé : un paragraphe trop long se partage entre deux phrases).
import type { ReactNode } from "react";
import type { ExportBundle } from "../bundle";
import type { ExportFormat } from "../options";
import { FORMAT_SIZE } from "../options";
import { HANKO, glyphUri, paper, stampRingUri, starUri, tapeUri, waxUri } from "../visuals";
import { Abs, F, FILE, Pic, awardLine, fitLogo, mix, signature, splitName, type Page } from "./kit";
import { blockHeight, fitSize, lineCount } from "../measure";

type Item = { h: number; gap: number; el: (x: number, y: number) => ReactNode; para?: { text: string; size: number; lh: number } };

const SEPIA = "#3b2a1a";
const SEPIA_SOFT = "rgba(59,42,26,.62)";
const PARCH = "#efe4cb";

export async function fiche(b: ExportBundle, format: ExportFormat, scale: number): Promise<Page[]> {
  // Publication et story : on resserre légèrement la typographie (jusqu'à -18 %) si cela évite
  // un second feuillet ; sinon on garde la taille de base et le dossier passe en plusieurs feuillets.
  const k0 = format === "a4" ? 1.06 : format === "story" ? 1.04 : 0.94;
  if (format === "a4") return compose(b, format, scale, k0);
  for (const f of [1, 0.95, 0.9, 0.86, 0.82]) {
    const pages = await compose(b, format, scale, k0 * f);
    if (pages.length === 1) return pages;
  }
  return compose(b, format, scale, k0);
}

async function compose(b: ExportBundle, format: ExportFormat, scale: number, k: number): Promise<Page[]> {
  const { w: W, h: H } = FORMAT_SIZE[format];
  const { m, accent } = b;
  const a4 = format === "a4", story = format === "story";
  const M = a4 ? 92 : 64; // marge intérieure
  const CW = W - 2 * M;
  const ink = mix(accent, SEPIA, 0.6); // accent assombri, lisible sur le papier
  const { main: nameMain, sub } = splitName(m.name);
  const alias = sub ?? m.alias;
  const glyph = glyphUri(m.rank, ink);

  // ── Ressources ─────────────────────────────────────────────────────────────────
  const paperImg = await paper(W, H, PARCH, scale, { seed: m.id, stains: false, fiber: 0.28 });
  const pw = Math.round((a4 ? 380 : story ? 400 : 300) * k);
  const ph = Math.round(pw * 1.25);
  const mainPhoto = await b.photo(b.main, pw, ph, scale);
  const sw = Math.round(pw * 0.56), sh = Math.round(sw * 1.22);
  const secondPhoto = b.second ? await b.photo(b.second, sw, sh, scale) : null;

  // ── Sections (blocs mesurés) ───────────────────────────────────────────────────
  const T = { body: 22 * k, lh: 1.5, label: 15 * k };
  const items: Item[] = [];
  let sec = 0;
  const heading = (title: string): Item => {
    const n = ++sec, roman = ["I", "II", "III", "IV", "V", "VI"][n - 1];
    return {
      h: 52 * k, gap: 18 * k, el: (x, y) => (
        <Abs key={`h${n}`} x={x} y={y} w={CW} h={52 * k} style={{ alignItems: "center" }}>
          <span style={{ fontFamily: F.roman, fontWeight: 900, fontSize: 30 * k, color: ink, marginRight: 14 }}>{`${roman}.`}</span>
          <span style={{ fontFamily: F.roman, fontWeight: 700, fontSize: 28 * k, color: SEPIA, letterSpacing: 1.5 }}>{title}</span>
          <div style={{ display: "flex", flex: 1, height: 5, marginLeft: 18, borderTop: `1.5px solid ${SEPIA_SOFT}`, borderBottom: `1.5px solid ${SEPIA_SOFT}` }} />
        </Abs>
      ),
    };
  };
  const para = (text: string, key: string, italic = false): Item => {
    const size = T.body;
    const h = blockHeight(text, italic ? FILE.serifItalic : FILE.serif, size, CW, T.lh);
    return {
      h, gap: 14 * k, para: { text, size, lh: T.lh },
      el: (x, y) => <Abs key={key} x={x} y={y} w={CW} style={{ fontFamily: F.serif, fontStyle: italic ? "italic" : "normal", fontSize: size, lineHeight: T.lh, color: SEPIA }}>{text}</Abs>,
    };
  };

  // I. Biographie
  const bio = m.bio.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (bio.length) {
    items.push(heading("Biographie"));
    bio.forEach((p, i) => items.push(para(p, `bio${i}`)));
  }

  // II. Pouvoirs consignés
  const powers: { kind: string; name: string; sens?: string; effet: string }[] = [];
  if (m.special) powers.push({ kind: "Coup spécial", name: m.special.name, effet: m.special.effect });
  if (m.bankai) powers.push({ kind: "Bankai", name: m.bankai.nom, sens: m.bankai.sens, effet: m.bankai.effet });
  if (m.domaine) powers.push({ kind: "Extension du territoire", name: m.domaine.nom, sens: m.domaine.sens, effet: m.domaine.effet });
  if (powers.length) {
    items.push(heading("Pouvoirs consignés"));
    powers.forEach((p, i) => {
      const nameSize = fitSize(p.name, FILE.uiBlackItalic, { max: 32 * k, min: 22, width: CW - 40, upper: true, lines: 2 });
      const nameH = lineCount(p.name.toUpperCase(), FILE.uiBlackItalic, nameSize, (CW - 40) * 0.97) * nameSize * 1.02;
      const sensH = p.sens ? blockHeight(`« ${p.sens} »`, FILE.serifItalic, 20 * k, CW - 40, 1.4) + 4 : 0;
      const effH = blockHeight(p.effet, FILE.body, 20 * k, CW - 40, 1.42);
      const h = 26 * k + nameH + sensH + effH + 34 * k;
      items.push({
        h, gap: 16 * k, el: (x, y) => (
          <Abs key={`pw${i}`} x={x} y={y} w={CW} h={h} style={{ flexDirection: "column", padding: `${14 * k}px 20px ${16 * k}px 24px`, borderLeft: `6px solid ${ink}`, background: "rgba(255,250,236,.5)" }}>
            <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 15 * k, letterSpacing: 2.5, color: ink, textTransform: "uppercase" }}>{p.kind}</span>
            <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: nameSize, lineHeight: 1.02, color: SEPIA, textTransform: "uppercase", marginTop: 4 }}>{p.name}</span>
            {p.sens && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: 20 * k, lineHeight: 1.4, color: SEPIA_SOFT, marginTop: 4 }}>{`« ${p.sens} »`}</span>}
            <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 20 * k, lineHeight: 1.42, color: SEPIA, marginTop: 6 }}>{p.effet}</span>
          </Abs>
        ),
      });
    });
  }

  // III. Palmarès
  if (m.awards.length) {
    items.push(heading("Palmarès"));
    const star = starUri(ink);
    m.awards.forEach((a, i) => {
      const titleH = blockHeight(awardLine(a), FILE.uiBold, 25 * k, CW - 50, 1.15);
      const descH = a.description ? blockHeight(a.description, FILE.body, 19 * k, CW - 50, 1.4) + 4 : 0;
      const h = titleH + descH;
      items.push({
        h, gap: 14 * k, el: (x, y) => (
          <Abs key={`aw${i}`} x={x} y={y} w={CW} h={h}>
            <img src={star} width={28 * k} height={28 * k} style={{ marginTop: 1, marginRight: 16 }} />
            <div style={{ display: "flex", flexDirection: "column", width: CW - 50 }}>
              <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 25 * k, lineHeight: 1.15, color: SEPIA }}>{awardLine(a)}</span>
              {a.description && <span style={{ fontFamily: F.body, fontWeight: 500, fontSize: 19 * k, lineHeight: 1.4, color: SEPIA_SOFT, marginTop: 4 }}>{a.description}</span>}
            </div>
          </Abs>
        ),
      });
    });
  }

  // IV. Univers favoris (jaquettes réelles ; un titre sans jaquette reste écrit)
  if (b.works.length) {
    items.push(heading("Univers favoris"));
    const cw = Math.round(132 * k), ch = Math.round(cw * 1.42), gapX = 22 * k;
    const cols = Math.max(3, Math.floor((CW + gapX) / (cw + gapX)));
    const capH = 2 * 17 * k * 1.12 + 8;
    for (let r = 0; r * cols < b.works.length; r++) {
      const row = b.works.slice(r * cols, r * cols + cols);
      items.push({
        h: ch + capH, gap: 18 * k, el: (x, y) => (
          <Abs key={`wk${r}`} x={x} y={y} w={CW} h={ch + capH}>
            {row.map((wk, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", position: "absolute", left: i * (cw + gapX), top: 0, width: cw }}>
                {wk.cover
                  ? <img src={wk.cover.src} width={cw} height={ch} style={{ objectFit: "cover", border: `3px solid ${SEPIA}`, boxShadow: `5px 5px 0 rgba(59,42,26,.28)` }} />
                  : <div style={{ display: "flex", width: cw, height: ch, background: SEPIA, alignItems: "center", justifyContent: "center", padding: 10, fontFamily: F.ui, fontWeight: 900, fontSize: 18 * k, color: PARCH, textAlign: "center", textTransform: "uppercase" }}>{wk.title}</div>}
                <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 17 * k, lineHeight: 1.12, color: SEPIA, marginTop: 8, maxHeight: capH, overflow: "hidden" }}>{wk.title}</span>
              </div>
            ))}
          </Abs>
        ),
      });
    }
  }

  // ── En-tête du premier feuillet : registre, photos, état civil ───────────────────
  const headH = 118 * k;
  const photoTop = M + headH + 34 * k;
  const fieldsX = M + pw + 64 * k, fieldsW = W - M - fieldsX;
  const nameSize = fitSize(nameMain, "Cinzel-Black", { max: 64 * k, min: 30, width: fieldsW, lines: 2, upper: false });
  const nameLines = lineCount(nameMain, "Cinzel-Black", nameSize, fieldsW * 0.97);
  const fields: [string, string][] = [
    ...(alias ? [["Alias", alias] as [string, string]] : []),
    ["Grade", m.romaji ? `${m.rank} · ${m.romaji}` : m.rank],
    ...(m.country ? [["Pays", m.country] as [string, string]] : []),
    ...(m.birthday ? [["Anniversaire", m.birthday] as [string, string]] : []),
    ["Édition", m.edition[0].toUpperCase() + m.edition.slice(1)],
  ];
  const originFit = b.origin ? fitLogo(b.origin.logo, fieldsW * 0.7, 70 * k) : null;
  const rankFit = b.rankLogo ? fitLogo(b.rankLogo, fieldsW * 0.42, 50 * k) : null;
  const fieldsH = 24 * k + nameLines * nameSize * 1.05 + 20 + fields.length * 50 * k + (originFit ? originFit.h + 40 * k : 0) + (m.stats ? 92 * k : 0);
  const photosH = ph + (secondPhoto ? sh * 0.45 + 40 * k : 46 * k);
  const firstFlowY = photoTop + Math.max(photosH, fieldsH) + 30 * k;

  const stats = m.stats ? ([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as [string, number][]) : null;

  const firstHead = (
    <>
      {/* Registre */}
      <Abs x={M} y={M} w={CW} h={headH} style={{ alignItems: "center" }}>
        <div style={{ display: "flex", width: 92 * k, height: 92 * k, borderRadius: 60, border: `3px solid ${SEPIA}`, alignItems: "center", justifyContent: "center", marginRight: 22 }}>
          {glyph && <img src={glyph} width={58 * k} height={58 * k} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 16 * k, letterSpacing: 4, color: SEPIA_SOFT, textTransform: "uppercase" }}>Registre des mages · Archives</span>
          <span style={{ fontFamily: F.roman, fontWeight: 900, fontSize: 40 * k, color: SEPIA, lineHeight: 1.1 }}>Guilde Otaku</span>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 20 * k, letterSpacing: 2.5, color: ink, textTransform: "uppercase" }}>{`Dossier de mage N°${b.no}`}</span>
        </div>
      </Abs>
      <Abs x={M} y={M + headH + 8} w={CW} h={8} style={{ borderTop: `2.5px solid ${SEPIA}`, borderBottom: `1px solid ${SEPIA}` }} />
      {/* Tampon d'archives (texte réel posé sur l'anneau) */}
      <Abs x={W - M - 170 * k} y={M - 14 * k} w={170 * k} h={170 * k} style={{ transform: "rotate(-14deg)", alignItems: "center", justifyContent: "center", opacity: 0.82 }}>
        <img src={stampRingUri(HANKO)} width={170 * k} height={170 * k} style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 15 * k, letterSpacing: 2, color: HANKO, textTransform: "uppercase" }}>Archives</span>
          <span style={{ fontFamily: F.impact, fontSize: 34 * k, color: HANKO, lineHeight: 1 }}>{b.no}</span>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 13 * k, letterSpacing: 2, color: HANKO, textTransform: "uppercase" }}>{b.roman}</span>
        </div>
      </Abs>
      {/* Photos fixées au ruban */}
      <Abs x={M + 6} y={photoTop} w={pw + 20} h={ph + 20} style={{ transform: "rotate(-2.2deg)", flexDirection: "column" }}>
        <div style={{ display: "flex", padding: 10, background: "#fbf6ea", boxShadow: "6px 8px 0 rgba(59,42,26,.25)" }}>
          <img src={mainPhoto.src} width={pw} height={ph} />
        </div>
        <img src={tapeUri()} width={150} height={42} style={{ position: "absolute", left: pw / 2 - 65, top: -20, transform: "rotate(3deg)" }} />
        <span style={{ position: "absolute", left: 18, bottom: -46 * k, fontFamily: F.hand, fontSize: 34 * k, color: SEPIA }}>{b.main === "anime" ? "Anime" : "Réel"}</span>
      </Abs>
      {secondPhoto && (
        <Abs x={M + pw - sw + 14} y={photoTop + ph - sh * 0.55} w={sw + 20} h={sh + 20} style={{ transform: "rotate(4deg)", flexDirection: "column" }}>
          <div style={{ display: "flex", padding: 8, background: "#fbf6ea", boxShadow: "5px 7px 0 rgba(59,42,26,.3)" }}>
            <img src={secondPhoto.src} width={sw} height={sh} />
          </div>
          <img src={tapeUri()} width={110} height={32} style={{ position: "absolute", left: sw / 2 - 45, top: -14, transform: "rotate(-5deg)" }} />
          <span style={{ position: "absolute", right: 4, bottom: -44 * k, fontFamily: F.hand, fontSize: 32 * k, color: SEPIA }}>{b.second === "real" ? "Réel" : "Anime"}</span>
        </Abs>
      )}
      {/* État civil */}
      <Abs x={fieldsX} y={photoTop} w={fieldsW} style={{ flexDirection: "column" }}>
        <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: T.label, letterSpacing: 3, color: SEPIA_SOFT, textTransform: "uppercase" }}>Nom du mage</span>
        <span style={{ fontFamily: F.roman, fontWeight: 900, fontSize: nameSize, lineHeight: 1.05, color: SEPIA, marginTop: 4, marginBottom: 20 }}>{nameMain}</span>
        {fields.map(([t, v]) => (
          <div key={t} style={{ display: "flex", alignItems: "flex-end", height: 50 * k, borderBottom: `1.5px dashed ${SEPIA_SOFT}` }}>
            <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: T.label, letterSpacing: 2.5, color: SEPIA_SOFT, textTransform: "uppercase", width: 150 * k, marginBottom: 8 }}>{t}</span>
            <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 25 * k, color: SEPIA, marginBottom: 5 }}>{v}</span>
          </div>
        ))}
        {stats && (
          <div style={{ display: "flex", marginTop: 22 * k }}>
            {stats.map(([t, v]) => (
              <div key={t} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: fieldsW / 3, borderLeft: t === "FOR" ? "none" : `1.5px solid ${SEPIA_SOFT}` }}>
                <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: T.label, letterSpacing: 2.5, color: SEPIA_SOFT }}>{t}</span>
                <span style={{ fontFamily: F.impact, fontSize: 44 * k, color: ink, lineHeight: 1.05 }}>{v}</span>
              </div>
            ))}
          </div>
        )}
        {b.origin && originFit && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 22 * k }}>
            <span style={{ fontFamily: F.ui, fontWeight: 700, fontSize: T.label, letterSpacing: 3, color: SEPIA_SOFT, textTransform: "uppercase", marginBottom: 8 }}>Personnage tiré de</span>
            <div style={{ display: "flex", alignItems: "center" }}>
              <img src={b.origin.logo.src} width={originFit.w} height={originFit.h} />
            </div>
          </div>
        )}
      </Abs>
    </>
  );

  // ── Répartition en feuillets ───────────────────────────────────────────────────
  const contHead = 70 * k;
  const sealS = 124 * k;
  const footY = H - M * 0.45 - 46 * k;
  const sealY = footY - sealS * 0.62;
  const bottom = Math.min(H - M - 40 * k, sealY - 14);
  const pages: { y0: number; els: ReactNode[] }[] = [{ y0: firstFlowY, els: [] }];
  let y = firstFlowY;
  const newPage = () => { pages.push({ y0: M + contHead, els: [] }); y = M + contHead; };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const isHeading = !it.para && it.h <= 52 * k + 1 && i + 1 < items.length;
    // Un titre ne reste jamais seul en bas de feuillet.
    const need = isHeading ? it.h + it.gap + Math.min(items[i + 1].h, 140 * k) : it.h;
    if (y + need > bottom && y > pages[pages.length - 1].y0 + 1) {
      // Paragraphe trop long : on le partage entre deux phrases si une partie tient.
      if (it.para && !isHeading) {
        const sentences = it.para.text.match(/[^.!?…]+[.!?…]+["»”)]*\s*|.+$/g) ?? [it.para.text];
        let head = "";
        for (const s of sentences) {
          const cand = head + s;
          if (y + blockHeight(cand.trim(), FILE.serif, it.para.size, CW, it.para.lh) > bottom) break;
          head = cand;
        }
        if (head.trim() && head.length < it.para.text.length) {
          const first = para(head.trim(), `${i}a`), rest = para(it.para.text.slice(head.length).trim(), `${i}b`);
          pages[pages.length - 1].els.push(first.el(M, y));
          newPage();
          items.splice(i + 1, 0, rest);
          continue;
        }
      }
      newPage();
    }
    pages[pages.length - 1].els.push(it.el(M, y));
    y += it.h + it.gap;
  }

  // Une story ou une publication d'une page qui déborde passe en plusieurs feuillets ; le
  // dernier porte le sceau de cire et la mention de classement.
  const total = pages.length;
  const wax = waxUri(mix(accent, "#5a0d14", 0.6), m.id);
  const sealGlyph = glyphUri(m.rank, "rgba(255,240,220,.85)");
  const out: Page[] = pages.map((p, idx) => {
    const last = idx === total - 1;
    return {
      node: (
        <div style={{ display: "flex", position: "relative", width: W, height: H, background: PARCH }}>
          <Pic img={paperImg} x={0} y={0} w={W} h={H} />
          <Abs x={M * 0.45} y={M * 0.45} w={W - M * 0.9} h={H - M * 0.9} style={{ border: `2px solid ${SEPIA_SOFT}` }} />
          <Abs x={M * 0.45 + 8} y={M * 0.45 + 8} w={W - M * 0.9 - 16} h={H - M * 0.9 - 16} style={{ border: `1px solid ${SEPIA_SOFT}` }} />
          {idx === 0 ? firstHead : (
            <Abs x={M} y={M} w={CW} h={contHead - 20} style={{ alignItems: "center", justifyContent: "space-between", borderBottom: `2px solid ${SEPIA}` }}>
              <span style={{ fontFamily: F.roman, fontWeight: 900, fontSize: 26 * k, color: SEPIA }}>{nameMain}</span>
              <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 17 * k, letterSpacing: 2.5, color: ink, textTransform: "uppercase" }}>{`Dossier N°${b.no} · suite`}</span>
            </Abs>
          )}
          {p.els}
          {last && (
            <Abs x={W - M - sealS + 6} y={sealY} w={sealS} h={sealS} style={{ alignItems: "center", justifyContent: "center", transform: "rotate(-8deg)" }}>
              <img src={wax} width={sealS} height={sealS} style={{ position: "absolute", left: 0, top: 0 }} />
              {sealGlyph && <img src={sealGlyph} width={sealS * 0.46} height={sealS * 0.46} />}
            </Abs>
          )}
          <Abs x={M} y={footY} w={CW - (last ? sealS + 10 : 0)} h={30 * k} style={{ alignItems: "center", justifyContent: "space-between", fontFamily: F.ui, fontWeight: 700, fontSize: 15 * k, letterSpacing: 3, color: SEPIA_SOFT, textTransform: "uppercase" }}>
            <span>{signature(b)}</span>
            {b.rankLogo && rankFit && idx === 0 ? <img src={b.rankLogo.src} width={rankFit.w * 0.6} height={rankFit.h * 0.6} /> : <span />}
            <span>{`Feuillet ${idx + 1}/${total}`}</span>
          </Abs>
        </div>
      ),
    };
  });
  return out;
}

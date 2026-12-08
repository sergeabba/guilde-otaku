"use client";
// ALL STARS D.3 : carte collector « Gravure » (1080 x 1350), base retenue. Une édition par
// grade, tirée de sa matière historique :
// - Fondateur : édition signature, papier ivoire à la feuille d'or, double cadre, tranche dorée ;
// - Monarque : noir et or, damas, velours ; Ex Monarque : bronze patiné, gravure en hachures ;
// - Ordre Céleste : nuit et argent, constellations ; Revenant : obsidienne, fêlures d'or ;
// - New G dorée : laque et or rose, vagues ; Futurs Espoirs : émail azur, aube ;
// - Vieux Briscard : cuir cousu, courbes de niveau ; Fantôme : étain givré, brume.
// Distinctions réelles affichées (titre et année), recadrage de l'admin respecté, logos grands.
// Exportable seulement avec data-ready="ok".
import type { CSSProperties } from "react";
import type { ASData, ASMember } from "../data";
import { RankGlyph, pad3 } from "../kit";
import { LogoPlate, aliasOf, heroName, useReady } from "../d2/parts";
import { Cutout, Motif, Photo, editionLabel, lookOf, lookVars, resourceOf, type CardFace } from "./look";

function Power({ m }: { m: ASMember }) {
  const p = m.special ? { l: "Coup spécial", n: m.special.name, t: m.special.effect } : m.bankai ? { l: "Bankai", n: m.bankai.nom, t: m.bankai.effet || m.bankai.sens } : m.domaine ? { l: "Territoire", n: m.domaine.nom, t: m.domaine.effet } : null;
  if (!p) return null;
  return <div className="g3-pow"><span>{p.l}</span><b>{p.n}</b><p>{p.t}</p></div>;
}

function Stats({ m }: { m: ASMember }) {
  if (!m.stats) return null;
  return (
    <dl className="g3-dia">
      {([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as const).map(([k, v]) => (
        <div key={k}><dd>{v}</dd><dt>{k}</dt></div>
      ))}
    </dl>
  );
}

function Palmares({ m }: { m: ASMember }) {
  const a = m.awardsFull;
  if (!a.length) return <span className="g3-aw is-empty" />;
  const shown = a.slice(0, 3);
  return (
    <div className={`g3-aw n${shown.length}`}>
      <small>{a.length > 1 ? `${a.length} distinctions` : "Distinction"}</small>
      <ol>{shown.map((x, i) => <li key={i}><b>{x.title}</b>{x.year ? <i>{x.year}</i> : null}</li>)}</ol>
      {a.length > 3 && <em>et {a.length - 3} autre{a.length > 4 ? "s" : ""}</em>}
    </div>
  );
}

export function CardGravure3({ m, data, face = "both" }: { m: ASMember; data: ASData; face?: CardFace }) {
  const ref = useReady<HTMLDivElement>();
  const look = lookOf(m);
  const main = face === "real" ? "real" : "anime";
  const res = resourceOf(m, main);
  const n = heroName(m);
  const longest = Math.max(...n.split(/\s+/).map((w) => w.length));
  const size = n.length <= 14 ? Math.min(96, Math.floor(880 / (n.length * 0.74))) : Math.min(84, Math.floor(880 / (longest * 0.78)));
  const medal = face === "both" && m.real && m.anime;
  return (
    <div ref={ref} className={`g3 ed-${look.edition} tex-${m.mat.tex}${look.darkPaper ? " is-dark" : ""}`} style={lookVars(m)} data-g={m.world} data-member={m.id}>
      <div className="g3-paper">
        <Motif m={m} className="g3-ground" />
        <div className={`g3-win is-${res}`}>
          <span className="g3-field" aria-hidden="true"><Motif m={m} /></span>
          {res === "whole" || res === "bust" ? <Cutout m={m} eager className="g3-art" /> : <Photo m={m} kind={res === "photo" ? "real" : "anime"} eager className="g3-art" />}
          <span className="g3-arch" aria-hidden="true" />
        </div>
        {res === "whole" && <div className="g3-break" aria-hidden="true"><Cutout m={m} eager className="g3-art" /></div>}
        <b className="g3-roman">{m.roman}</b>
        <span className="g3-medal"><RankGlyph rank={m.rank} /></span>
        <Stats m={m} />
        {medal && (
          <figure className="g3-real"><Photo m={m} kind="real" eager /><figcaption>Réel</figcaption></figure>
        )}
        {look.edition === "signature" && <p className="g3-sign" aria-hidden="true">{n}</p>}
        <div className="g3-text">
          <p className="g3-ed">{editionLabel(m)}</p>
          <h2 className="g3-name" style={{ fontSize: size } as CSSProperties}>{n}</h2>
          <p className="g3-rank"><b>{m.rank}</b><i>{aliasOf(m) ? `${aliasOf(m)} · ` : ""}{m.romaji}</i></p>
          <Power m={m} />
          <div className="g3-logos">
            <LogoPlate src={m.series?.logo ?? null} tone={m.seriesTone} label={m.series ? `Tiré de ${m.series.title}` : "Personnage tiré de"} />
            <Palmares m={m} />
            <LogoPlate src={m.rankLogo} tone={m.rankTone} label={`Anime du grade`} />
          </div>
          <p className="g3-foot">
            <span>Guilde Otaku · N°{pad3(m.no)}</span>
            <span>{[m.birthday ?? data.dateLabel, m.country].filter(Boolean).join(" · ")}</span>
            <span>{m.material}</span>
          </p>
        </div>
      </div>
    </div>
  );
}


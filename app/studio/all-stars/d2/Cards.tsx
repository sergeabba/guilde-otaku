"use client";
// ALL STARS D.2 : deux évolutions de l'ancienne carte de mage (Dr Leyna-Chloé), 1080 x 1350.
// On garde : bordures fines de matière, numéro romain, médaillon d'emblème, arche du portrait,
// losanges de capacités, médaillon Réel, encadré du coup spécial, logos légendés, distinctions,
// pied de carte daté. Trois finitions tirées des familles de tenue existantes :
// standard (brume, mage), premium (astre), prestige (or). Aucun grade nouveau.
// - Gravure : papier, cadre de métal, rosace guillochée. La plus proche de la carte d'origine.
// - Onyx : encre, filets de métal, illustration plus large, tranche gravée.
// Une carte n'est exportable qu'avec data-ready="ok" (toutes ses images décodées).
import type { CSSProperties } from "react";
import type { ASData, ASMember } from "../data";
import { RankGlyph, Shot, pad3 } from "../kit";
import { LogoPlate, Rosace, aliasOf, flushOf, gradeVars, heroName, useReady, type Face } from "./parts";

type C = { m: ASMember; data: ASData; face?: Face };
const FINISH_LABEL = { standard: "Collection", premium: "Collection premium", prestige: "Collection prestige" } as const;

/** Taille du nom pour une ligne (Cinzel ou Archivo). */
const fit = (s: string, max: number, width: number, k: number) => Math.min(max, Math.floor(width / Math.max(5, s.length * k)));

function Power({ m, className }: { m: ASMember; className: string }) {
  const p = m.special ? { l: "Coup spécial", n: m.special.name, t: m.special.effect } : m.bankai ? { l: "Bankai", n: m.bankai.nom, t: m.bankai.effet || m.bankai.sens } : m.domaine ? { l: "Territoire", n: m.domaine.nom, t: m.domaine.effet } : null;
  if (!p) return null;
  return <div className={className}><span>{p.l}</span><b>{p.n}</b><p>{p.t}</p></div>;
}

function Diamonds({ m, className }: { m: ASMember; className: string }) {
  if (!m.stats) return null;
  return (
    <dl className={className}>
      {([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as const).map(([k, v]) => (
        <div key={k}><dd>{v}</dd><dt>{k}</dt></div>
      ))}
    </dl>
  );
}

function Art({ m, face, mode }: { m: ASMember; face: Face; mode: "window" | "break" | "full" }) {
  const kind = face === "real" ? (m.real ? "real" : "anime") : m.cut ? "cut" : "anime";
  const cutCls = kind === "cut" ? (flushOf(m) ? " is-flush" : " is-whole") : " is-photo";
  return <Shot m={m} kind={kind} eager className={`cd-art${cutCls} is-${mode}`} />;
}

function Medallion({ m, face, className }: { m: ASMember; face: Face; className: string }) {
  const other = face === "anime" ? "real" : "anime";
  if (other === "real" ? !m.real : !m.anime) return null;
  return <figure className={className}><Shot m={m} kind={other} eager /><figcaption>{other === "real" ? "Réel" : "Anime"}</figcaption></figure>;
}

function Foot({ m, data, className }: C & { className: string }) {
  return (
    <p className={className}>
      <span>Guilde Otaku · N°{pad3(m.no)}</span>
      <span>{[m.birthday ?? data.dateLabel, m.country].filter(Boolean).join(" · ")}</span>
      <span>{m.material}</span>
    </p>
  );
}

/* ───────── Gravure ───────── */

export function CardGravure({ m, data, face = "anime" }: C) {
  const ref = useReady<HTMLDivElement>();
  const n = heroName(m);
  const art = m.finish === "prestige" ? "full" : m.finish === "premium" && face === "anime" && m.cut && !flushOf(m) ? "break" : "window";
  return (
    <div ref={ref} className={`cg fin-${m.finish} tex-${m.mat.tex}`} style={gradeVars(m)} data-member={m.id}>
      <div className="cg-paper">
        <Rosace m={m} className="cg-ros" rings={art === "full" ? 10 : 22} />
        <div className={`cg-win is-${art}`}>
          <span className="cg-field" aria-hidden="true"><Rosace m={m} rings={14} /></span>
          <Art m={m} face={face} mode={art} />
          {art !== "full" && <span className="cg-arch" aria-hidden="true" />}
        </div>
        {art === "break" && <div className="cg-break"><Art m={m} face={face} mode="break" /></div>}
        <span className="cg-corner is-tl" aria-hidden="true" /><span className="cg-corner is-tr" aria-hidden="true" />
        <span className="cg-corner is-bl" aria-hidden="true" /><span className="cg-corner is-br" aria-hidden="true" />
        <b className="cg-roman" style={{ "--len": m.roman.length } as CSSProperties}>{m.roman}</b>
        <span className="cg-medal"><RankGlyph rank={m.rank} /></span>
        <Diamonds m={m} className="cg-dia" />
        <Medallion m={m} face={face} className="cg-real" />
        <div className="cg-text">
          <p className="cg-fin">{FINISH_LABEL[m.finish]}</p>
          <h2 className="cg-name" style={{ fontSize: fit(n, 92, 900, 0.78) }}>{n}</h2>
          <p className="cg-rank"><b>{m.rank}</b><i>· {aliasOf(m) ? `${aliasOf(m)} · ` : ""}{m.romaji}</i></p>
          <Power m={m} className="cg-pow" />
          <div className="cg-logos">
            <LogoPlate src={m.series?.logo ?? null} tone={m.seriesTone} label="Personnage tiré de" />
            {m.awards.length > 0 && <p className="cg-aw"><b>{m.awards.length}</b>distinction{m.awards.length > 1 ? "s" : ""}</p>}
            <LogoPlate src={m.rankLogo} tone={m.rankTone} label="Anime du grade" />
          </div>
          <Foot m={m} data={data} className="cg-foot" />
        </div>
      </div>
    </div>
  );
}

/* ───────── Onyx ───────── */

export function CardOnyx({ m, data, face = "anime" }: C) {
  const ref = useReady<HTMLDivElement>();
  const n = heroName(m);
  return (
    <div ref={ref} className={`co fin-${m.finish} tex-${m.mat.tex}`} style={gradeVars(m)} data-member={m.id}>
      <div className="co-art">
        <span className="co-field" aria-hidden="true"><Rosace m={m} rings={16} /></span>
        <Art m={m} face={face} mode={m.finish === "prestige" ? "full" : "window"} />
      </div>
      <span className="co-rule" aria-hidden="true" />
      <p className="co-edge" aria-hidden="true">Guilde Otaku · All Stars · N°{pad3(m.no)} · {m.rank} · {m.material}</p>
      <div className="co-top">
        <b className="co-roman">{m.roman}</b>
        <span className="co-no">N°{pad3(m.no)}</span>
        <span className="co-medal"><RankGlyph rank={m.rank} /></span>
      </div>
      <Medallion m={m} face={face} className="co-real" />
      <div className="co-panel">
        <p className="co-fin">{FINISH_LABEL[m.finish]}</p>
        {aliasOf(m) && <p className="co-alias">{aliasOf(m)}</p>}
        <h2 className="co-name" style={{ fontSize: fit(n, 112, 980, 0.56) }}>{n}</h2>
        <p className="co-rank"><RankGlyph rank={m.rank} /><b>{m.rank}</b><i>{m.romaji}</i></p>
        <div className="co-mid">
          <Diamonds m={m} className="co-dia" />
          <Power m={m} className="co-pow" />
        </div>
        <div className="co-logos">
          <LogoPlate src={m.series?.logo ?? null} tone={m.seriesTone} label="Personnage tiré de" />
          {m.awards.length > 0 && <p className="co-aw"><b>{m.awards.length}</b>distinction{m.awards.length > 1 ? "s" : ""}</p>}
          <LogoPlate src={m.rankLogo} tone={m.rankTone} label="Anime du grade" />
        </div>
        <Foot m={m} data={data} className="co-foot" />
      </div>
    </div>
  );
}

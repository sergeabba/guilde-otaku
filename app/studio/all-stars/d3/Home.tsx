"use client";
// ALL STARS D.3 : accueil « Crossover ». Fusion de Vedette (le membre de la semaine domine
// l'écran-titre) et de Galerie (chaque rubrique a son image). La navigation fait partie de la
// scène : choisir une rubrique change l'ambiance, fait entrer son hôte et la présente.
// Le membre de la semaine n'apparaît qu'une fois ; une rubrique dont il est l'hôte montre
// les emblèmes des grades, pas un second portrait.
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { NAV, type PageId } from "../../../config/nav";
import { RANK_GLYPHS } from "../../../components/guilde/glyphs";
import type { ASData } from "../data";
import { RankGlyph, pad2, useTwoStep } from "../kit";
import { FaceSwitch, Generique, Saison, aliasOf } from "../d2/parts";
import { Figure, GradeMark, Motif, Name, Photo, lookVars, type Face } from "./look";

type H = { data: ASData; face: Face; setFace: (f: Face) => void };

const NAV_ID: Record<string, PageId> = { annuaire: "membres", birthdays: "birthdays", wanted: "wanted", teams: "teams", jeux: "jeux", fighters: "fighters", bibliotheque: "bibliotheque", cinema: "cinema" };

/** Ambiance de chaque rubrique : une couleur de lumière et une illustration au trait. */
const AMB: Record<string, { tint: string; art: ReactNode }> = {
  annuaire: { tint: "#d9b45a", art: <g><rect x="18" y="26" width="38" height="52" rx="3" transform="rotate(-14 37 52)" /><rect x="31" y="22" width="38" height="52" rx="3" /><rect x="44" y="26" width="38" height="52" rx="3" transform="rotate(14 63 52)" /><circle cx="50" cy="42" r="7" /><path d="M38 64 Q50 54 62 64" /></g> },
  wanted: { tint: "#d08a3c", art: <g><rect x="24" y="14" width="52" height="72" rx="2" /><path d="M24 30 H76 M24 72 H76" /><circle cx="50" cy="50" r="12" /><path d="M36 80 H64" /><circle cx="30" cy="20" r="2" /><circle cx="70" cy="20" r="2" /></g> },
  teams: { tint: "#ef7d32", art: <g><circle cx="50" cy="50" r="32" /><path d="M18 50 H82 M50 18 V82" /><path d="M27 27 Q42 50 27 73 M73 27 Q58 50 73 73" /></g> },
  jeux: { tint: "#4cc38a", art: <g><rect x="22" y="22" width="56" height="56" rx="10" transform="rotate(8 50 50)" /><circle cx="37" cy="37" r="4" /><circle cx="50" cy="50" r="4" /><circle cx="63" cy="63" r="4" /><circle cx="63" cy="37" r="4" /><circle cx="37" cy="63" r="4" /></g> },
  fighters: { tint: "#e5483a", art: <g><path d="M20 80 L72 22 L80 20 L78 28 L26 84 Z" /><path d="M80 80 L28 22 L20 20 L22 28 L74 84 Z" /><path d="M30 64 L40 74 M70 64 L60 74" /></g> },
  bibliotheque: { tint: "#c49a62", art: <g><rect x="20" y="24" width="12" height="56" /><rect x="34" y="18" width="14" height="62" /><rect x="50" y="28" width="10" height="52" /><rect x="62" y="22" width="14" height="58" transform="rotate(10 69 51)" /><path d="M14 82 H86" /></g> },
  birthdays: { tint: "#ff86b0", art: <g><rect x="24" y="50" width="52" height="30" rx="3" /><path d="M24 62 Q31 56 37 62 T50 62 T63 62 T76 62" /><path d="M50 50 V34" /><path d="M50 22 Q56 28 50 34 Q44 28 50 22 Z" /><path d="M18 80 H82" /></g> },
  cinema: { tint: "#d23a4c", art: <g><rect x="16" y="34" width="68" height="46" rx="3" /><path d="M16 34 L22 18 L84 26 L80 40" /><path d="M30 20 L34 36 M48 22 L50 38 M66 24 L66 40" /><path d="M16 46 H84" /></g> },
};

function Art({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg className={`d3-art ${className}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{AMB[id]?.art}</g>
    </svg>
  );
}

export function HomeCrossover({ data, face, setFace }: H) {
  const star = data.cast.find((x) => x.id === data.star) ?? data.cast[0];
  const { cur, bind } = useTwoStep(-1);
  const e = data.entries[cur];
  const host = e ? data.cast.find((x) => x.id === e.host) : null;
  const nav = e ? NAV.find((n) => n.id === NAV_ID[e.id]) : null;
  const amb = e ? AMB[e.id] : null;
  return (
    <section className="h3x" style={{ ...lookVars(star), ...(amb ? { "--amb": amb.tint } : null) } as CSSProperties} data-g={star.world} data-sel={e?.id ?? "none"}>
      <div className="h3x-bg" aria-hidden="true">
        <Motif m={star} className="h3x-motif" />
        {e && <span key={e.id} className="h3x-amb"><Art id={e.id} /></span>}
      </div>
      <Saison />
      <header className="h3x-top">
        <p className="d2-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-header.png" alt="" width={40} height={40} />
          <span><b>Guilde Otaku</b><i>All Stars · {data.total} membres</i></span>
        </p>
        <span className="h3x-week">Semaine {data.week} · {data.dateLabel}</span>
        <FaceSwitch face={face} setFace={setFace} m={star} />
      </header>

      <Figure m={star} face={face} eager className="h3x-fig" caption={`${star.first}, membre de la semaine`} />

      <div className="h3x-title">
        <p className="h3x-kick">Membre de la semaine</p>
        <Name m={star} className="h3x-name" max={112} min={46} k={13} />
        {aliasOf(star) && <p className="h3x-alias">{aliasOf(star)}</p>}
        <GradeMark m={star} />
        <p className="h3x-lede">{star.lede}</p>
        <p className="h3x-cta">
          <Link className="d2-btn is-solid" href={`/studio/all-stars/d3?s=perso&m=${star.id}`}>Découvrir le personnage</Link>
          <Link className="d2-btn" href={`/studio/all-stars/d3?s=carte&m=${star.id}`}>Sa carte</Link>
        </p>
      </div>

      <nav className="h3x-nav" aria-label="Rubriques de la Guilde">
        <ol>
          {data.entries.map((x, i) => {
            const n = NAV.find((y) => y.id === NAV_ID[x.id]);
            return (
              <li key={x.id} style={{ "--tint": AMB[x.id]?.tint } as CSSProperties}>
                <a href={x.href} {...bind(i)}>
                  <Art id={x.id} />
                  <span><b>{x.label}</b><i>{n?.jp}</i></span>
                  <small>{pad2(i + 1)}</small>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <aside className="h3x-cue" aria-live="polite">
        {e && nav ? (
          <div key={e.id} className="h3x-card">
            <p className="h3x-card__k"><Art id={e.id} /> {nav.jp} · {e.label}</p>
            <p className="h3x-card__blurb">{nav.blurb}</p>
            {host && host.id !== star.id ? (
              <p className="h3x-host" style={lookVars(host)}>
                <span className="h3x-host__ph"><Photo m={host} kind={face === "real" && host.real ? "real" : "anime"} /></span>
                <span><small>Hôte de la rubrique</small><b>{host.first}</b><i>{e.why}</i></span>
              </p>
            ) : (
              <p className="h3x-host is-grades">
                <span className="h3x-glyphs">{Object.keys(RANK_GLYPHS).slice(0, 9).map((r) => <RankGlyph key={r} rank={r} />)}</span>
                <span><small>{data.total} membres</small><i>Tous les grades de la Guilde</i></span>
              </p>
            )}
            <a className="d2-btn is-solid" href={e.href}>Ouvrir {e.label}</a>
          </div>
        ) : (
          <p className="h3x-hint">Choisissez une rubrique : un premier appui la présente, un second l’ouvre.</p>
        )}
      </aside>

      <footer className="h3x-foot"><Generique data={data} /></footer>
    </section>
  );
}

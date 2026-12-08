"use client";
// ALL STARS D.2 : trois compositions d'accueil, toutes avec le membre de la semaine en vedette,
// le générique du jour, les particules de saison et les huit rubriques (QG retiré).
// 1 · Vedette : écran-titre d'événement, sombre, le personnage domine, menu vertical.
// 2 · Générique : page d'ouverture papier et encre, seul le membre de la semaine est en couleur.
// 3 · Galerie : la colonnade de la Guilde, chaque rubrique est une arche avec son hôte.
import Link from "next/link";
import type { CSSProperties } from "react";
import type { ASData, ASMember } from "../data";
import { RankGlyph, Shot, pad2, useTwoStep } from "../kit";
import { FaceSwitch, Generique, Medal, Regard, Rosace, Saison, Stage, aliasOf, gradeVars, heroLines, heroName, type Face } from "./parts";

type H = { data: ASData; face: Face; setFace: (f: Face) => void };
const hostOf = (data: ASData, id: number) => data.cast.find((x) => x.id === id) ?? data.cast[0];
const starOf = (data: ASData) => hostOf(data, data.star);
const persoHref = (m: ASMember) => `/studio/all-stars/d2?s=perso-1&m=${m.id}`;

function Brand({ data }: { data: ASData }) {
  return (
    <p className="d2-brand">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-header.png" alt="" width={44} height={44} />
      <span><b>Guilde Otaku</b><i>All Stars · {data.total} membres</i></span>
    </p>
  );
}

/* ───────── 1 · Vedette ───────── */

export function HomeVedette({ data, face, setFace }: H) {
  const m = starOf(data);
  const { cur, bind } = useTwoStep(-1);
  const { pre, lines } = heroLines(m);
  const e = data.entries[cur];
  const host = e ? hostOf(data, e.host) : null;
  return (
    <section className="h1 d2-dark" style={gradeVars(m)} data-face={face}>
      <Regard m={m} face={face} className="h1-regard" />
      <Rosace m={m} spin className="h1-ros" />
      <Stage m={m} face={face} eager className="h1-stage" />
      <Saison />
      <header className="h1-top">
        <Brand data={data} />
        <span className="h1-week">Semaine {data.week} · {data.dateLabel}</span>
        <FaceSwitch face={face} setFace={setFace} m={m} />
      </header>
      <div className="h1-title">
        <p className="d2-kick"><Medal m={m} /> Membre de la semaine</p>
        <h1 className="h1-name">{pre && <small>{pre}</small>}{lines.map((l) => <span key={l}>{l}</span>)}</h1>
        {aliasOf(m) && <p className="h1-alias">{aliasOf(m)}</p>}
        <p className="h1-rank">{m.rank} · <i>{m.romaji}</i></p>
        <p className="h1-lede">{m.lede}</p>
        <p className="h1-cta">
          <Link className="d2-btn is-solid" href={persoHref(m)}>Découvrir le personnage</Link>
          <Link className="d2-btn" href={`/studio/all-stars/d2?s=carte-1&m=${m.id}`}>Sa carte</Link>
        </p>
      </div>
      <nav className="h1-nav" aria-label="Rubriques">
        <ol>
          {data.entries.map((x, i) => (
            <li key={x.id}>
              <a href={x.href} {...bind(i)}>
                <i>{pad2(i + 1)}</i><b>{x.label}</b>
              </a>
            </li>
          ))}
        </ol>
        <p className="h1-cue" aria-live="polite">
          {e && host ? (<><span className="h1-cue__face"><Shot m={host} kind={face === "real" ? "real" : "anime"} /></span><span><small>{e.label} · hôte</small><b>{host.first}</b>{e.why}</span></>) : <span>Survolez ou touchez une rubrique : un second appui l’ouvre.</span>}
        </p>
      </nav>
      <footer className="h1-foot">
        <Generique data={data} />
      </footer>
    </section>
  );
}

/* ───────── 2 · Générique ───────── */

export function HomeGenerique({ data, face, setFace }: H) {
  const m = starOf(data);
  // Première rubrique dont l'hôte n'est pas déjà en vedette : pas deux fois le même visage.
  const { cur, bind } = useTwoStep(Math.max(0, data.entries.findIndex((x) => x.host !== data.star)));
  const e = data.entries[cur];
  const host = hostOf(data, e.host);
  return (
    <section className="h2 d2-paper" style={gradeVars(m)} data-face={face}>
      <Rosace m={m} className="h2-ros" />
      <Saison />
      <header className="h2-top">
        <Brand data={data} />
        <span>All Stars · saison {data.year} · épisode {data.week}</span>
        <FaceSwitch face={face} setFace={setFace} m={m} />
      </header>
      <p className="h2-logo" aria-hidden="true"><span>Guilde</span><span>Otaku</span></p>
      <Stage m={m} face={face} eager className="h2-stage" />
      <div className="h2-credit">
        <p className="d2-kick">Membre de la semaine</p>
        <h1>{heroName(m)}</h1>
        {aliasOf(m) && <p className="h2-alias">dit « {aliasOf(m)} »</p>}
        <p className="h2-rank"><RankGlyph rank={m.rank} /> {m.rank} · <i>{m.romaji}</i></p>
        <p className="h2-lede">{m.lede}</p>
        <Link className="d2-btn is-ink" href={persoHref(m)}>Voir le personnage</Link>
      </div>
      <nav className="h2-eps" aria-label="Rubriques">
        <h2>Au programme</h2>
        <ol>
          {data.entries.map((x, i) => (
            <li key={x.id}><a href={x.href} {...bind(i)}><i>Ép. {pad2(i + 1)}</i><b>{x.label}</b></a></li>
          ))}
        </ol>
        <aside className="h2-cue" aria-live="polite" style={gradeVars(host)}>
          <span className="h2-cue__ph"><Shot m={host} kind={face === "real" ? "real" : "anime"} /></span>
          <p><small>Ép. {pad2(cur + 1)} · {e.label}</small><b>{host.first}</b>{e.why}</p>
          <a className="d2-btn is-ink" href={e.href}>Ouvrir {e.label}</a>
        </aside>
      </nav>
      <Generique data={data} className="h2-gen" />
    </section>
  );
}

/* ───────── 3 · Galerie ───────── */

export function HomeGalerie({ data, face, setFace }: H) {
  const m = starOf(data);
  const { cur, bind } = useTwoStep(-1);
  return (
    <section className="h3 d2-dark" style={gradeVars(m)} data-face={face}>
      <Saison />
      <header className="h3-top">
        <Brand data={data} />
        <span>Semaine {data.week} · {data.dateLabel}</span>
        <FaceSwitch face={face} setFace={setFace} m={m} />
      </header>
      <div className="h3-hero">
        <Rosace m={m} spin className="h3-ros" />
        <Stage m={m} face={face} eager className="h3-stage" />
        <div className="h3-title">
          <p className="d2-kick"><Medal m={m} /> À l’honneur cette semaine</p>
          <h1>{heroName(m)}</h1>
          <p className="h3-rank">{aliasOf(m) ? `${aliasOf(m)} · ` : ""}{m.rank} · <i>{m.romaji}</i></p>
          <Link className="d2-btn is-solid" href={persoHref(m)}>Découvrir le personnage</Link>
        </div>
      </div>
      <nav className="h3-hall" aria-label="Rubriques">
        <ol>
          {data.entries.map((x, i) => {
            const h = hostOf(data, x.host);
            return (
              <li key={x.id} style={{ ...gradeVars(h), "--i": i, "--d": Math.abs(i - 3.5) } as CSSProperties}>
                <a href={x.href} {...bind(i)}>
                  <span className="h3-arch"><Shot m={h} kind={face === "real" ? "real" : h.cut ? "cut" : "anime"} /></span>
                  <b>{x.label}</b>
                  <small>{x.why.includes(h.first) ? x.why : `${h.first} · ${x.why}`}</small>
                </a>
              </li>
            );
          })}
        </ol>
        <p className="h3-hint">{cur >= 0 ? `Touchez encore « ${data.entries[cur].label} » pour l’ouvrir.` : "Un appui choisit une arche, un second l’ouvre."}</p>
      </nav>
      <footer className="h3-foot"><Generique data={data} /></footer>
    </section>
  );
}

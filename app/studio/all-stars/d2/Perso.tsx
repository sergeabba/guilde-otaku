"use client";
// ALL STARS D.2 : trois écrans Personnage. Tous gardent numéro, nom, alias, grade et emblème,
// statistiques, distinctions, coup spécial, bankai, territoire, biographie, pays, anniversaire,
// logos, favoris, musique, relations, bascule Anime / Réel, téléchargement et partage.
// 1 · Showcase : scène sombre, le personnage domine, jauges gravées, pouvoirs en scènes.
// 2 · Casting : page papier, arche, rosace des capacités, grimoire des pouvoirs.
// 3 · Pouvoir : la scène du pouvoir choisi devient le décor du personnage.
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import PowerScene from "../../../components/member/PowerScene";
import type { ASMember } from "../data";
import { Shot } from "../kit";
import { Dossier, FaceSwitch, Logos, Medal, Numero, Regard, Rosace, Stage, StatRose, StatRules, aliasOf, flushOf, gradeVars, heroLines, heroName, type Face } from "./parts";

type Pp = { m: ASMember; face: Face; setFace: (f: Face) => void };
type PowerKind = "special" | "bankai" | "domaine";
const POWER_LABEL: Record<PowerKind, string> = { special: "Coup spécial", bankai: "Bankai", domaine: "Extension du territoire" };

function powersOf(m: ASMember) {
  const out: { kind: PowerKind; nom: string; sens: string; effet: string }[] = [];
  if (m.special) out.push({ kind: "special", nom: m.special.name, sens: "Attaque spéciale", effet: m.special.effect });
  if (m.bankai) out.push({ kind: "bankai", nom: m.bankai.nom, sens: m.bankai.sens, effet: m.bankai.effet });
  if (m.domaine) out.push({ kind: "domaine", nom: m.domaine.nom, sens: m.domaine.sens, effet: m.domaine.effet });
  return out;
}

/** Scène illustrée du pouvoir (composant existant, familles déduites du texte réel). Le
 *  détourage n'y entre que s'il est entier : un buste coupé reste dans son arche. */
function Scene({ m, p, face }: { m: ASMember; p: ReturnType<typeof powersOf>[number]; face: Face }) {
  const set = m.powerScenes?.[p.kind];
  const art = set?.art ?? (face === "anime" && m.cut && !flushOf(m) ? m.cut.src : null);
  return <PowerScene key={`${m.id}-${p.kind}`} kind={p.kind} id={`d2-${p.kind}-${m.id}`} seed={m.id} nom={p.nom} sens={p.sens} effet={p.effet} family={set?.family} art={art} />;
}

function Tabs({ list, cur, set, className = "" }: { list: ReturnType<typeof powersOf>; cur: number; set: (i: number) => void; className?: string }) {
  return (
    <div className={`d2-tabs ${className}`} role="tablist" aria-label="Pouvoirs">
      {list.map((p, i) => (
        <button key={p.kind} type="button" role="tab" aria-selected={cur === i} onClick={() => set(i)}><small>{POWER_LABEL[p.kind]}</small><b>{p.nom}</b></button>
      ))}
    </div>
  );
}

function Medallion({ m, face }: { m: ASMember; face: Face }) {
  const other = face === "anime" ? "real" : "anime";
  if (other === "real" ? !m.real : !m.anime) return null;
  return <figure className="d2-medallion"><Shot m={m} kind={other} /><figcaption>{other === "real" ? "Réel" : "Anime"}</figcaption></figure>;
}

function Back() {
  return <Link className="d2-back" href="/studio/all-stars/d2">Toutes les propositions</Link>;
}

/* ───────── 1 · Showcase ───────── */

export function PersoShowcase({ m, face, setFace }: Pp) {
  const list = powersOf(m);
  const [cur, set] = useState(0);
  const { pre, lines } = heroLines(m);
  return (
    <article className="p1 d2-dark" style={gradeVars(m)} data-face={face}>
      <section className="p1-hero">
        <Regard m={m} face={face} className="p1-regard" />
        <Rosace m={m} spin className="p1-ros" />
        <Stage m={m} face={face} eager className="p1-stage" />
        <header className="p1-top"><Back /><FaceSwitch face={face} setFace={setFace} m={m} /></header>
        <div className="p1-id">
          <Numero m={m} />
          <h1 className="p1-name">{pre && <small>{pre}</small>}{lines.map((l) => <span key={l}>{l}</span>)}</h1>
          {aliasOf(m) && <p className="p1-alias">{aliasOf(m)}</p>}
          <p className="p1-rank"><Medal m={m} /><span><b>{m.rank}</b><i>{m.romaji} · {m.generation}</i></span></p>
          <StatRules m={m} className="p1-rules" />
        </div>
        <aside className="p1-side">
          <Medallion m={m} face={face} />
          {m.awards.length > 0 && <p className="p1-aw"><b>{m.awards.length}</b> distinction{m.awards.length > 1 ? "s" : ""}<span>{m.awards.slice(0, 2).map((x) => x.title).join(" · ")}</span></p>}
          <Logos m={m} className="p1-logos" />
        </aside>
      </section>
      {list.length > 0 && (
        <section className="p1-pow" aria-label="Pouvoirs">
          <Tabs list={list} cur={cur} set={set} className="p1-tabs" />
          <Scene m={m} p={list[cur]} face={face} />
        </section>
      )}
      <Dossier m={m} face={face} tone="dark" />
    </article>
  );
}

/* ───────── 2 · Casting ───────── */

export function PersoCasting({ m, face, setFace }: Pp) {
  const list = powersOf(m);
  const free = face === "anime" && m.cut && !flushOf(m);
  return (
    <article className="p2 d2-paper" style={gradeVars(m)} data-face={face}>
      <header className="p2-top"><Back /><span className="p2-run">Guilde Otaku · fiche de casting · {m.rank}</span><FaceSwitch face={face} setFace={setFace} m={m} /></header>
      <section className="p2-hero">
        <div className="p2-fig">
          {free && <span className="p2-archback" aria-hidden="true"><Rosace m={m} rings={12} /></span>}
          <Stage m={m} face={face} eager className="p2-stage" />
          <Medallion m={m} face={face} />
          <Numero m={m} className="p2-no" />
        </div>
        <div className="p2-text">
          <p className="p2-rank"><Medal m={m} /> {m.rank} · <i>{m.romaji}</i></p>
          <h1 className="p2-name">{heroName(m)}</h1>
          {aliasOf(m) && <p className="p2-alias">dit « {aliasOf(m)} »</p>}
          <blockquote className="p2-lede">{m.lede}</blockquote>
          <div className="p2-cap">
            <StatRose m={m} />
            <dl className="p2-facts">
              {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
              {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
              <div><dt>Génération</dt><dd>{m.generation}</dd></div>
              {m.awards.length > 0 && <div><dt>Distinctions</dt><dd>{m.awards.length}</dd></div>}
            </dl>
          </div>
          <Logos m={m} className="p2-logos" />
        </div>
      </section>
      {list.length > 0 && (
        <section className="p2-grim" aria-label="Pouvoirs">
          <h2>Grimoire <small>{list.length} pouvoir{list.length > 1 ? "s" : ""}</small></h2>
          <ol>
            {list.map((p, i) => (
              <li key={p.kind} style={{ "--i": i } as CSSProperties}>
                <div className="p2-grim__scene"><Scene m={m} p={p} face={face} /></div>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Dossier m={m} face={face} tone="paper" />
    </article>
  );
}

/* ───────── 3 · Scène de pouvoir ───────── */

export function PersoPouvoir({ m, face, setFace }: Pp) {
  const list = powersOf(m);
  const [cur, set] = useState(0);
  const p = list[cur];
  const inScene = face === "anime" && !!m.cut && !flushOf(m);
  return (
    <article className="p3 d2-dark" style={gradeVars(m)} data-face={face}>
      <section className={`p3-hero${inScene ? " is-inscene" : ""} is-k-${p?.kind ?? "none"}`}>
        {p ? <Scene m={m} p={p} face={face} /> : <div className="p3-void"><Rosace m={m} spin /></div>}
        {!inScene && <Stage m={m} face={face} eager className="p3-stage" />}
        <header className="p3-hud">
          <Back />
          <div className="p3-who">
            <Numero m={m} />
            <span><b>{heroName(m)}</b><i>{aliasOf(m) ? `${aliasOf(m)} · ` : ""}{m.rank} · {m.romaji}</i></span>
            <Medal m={m} />
          </div>
          <FaceSwitch face={face} setFace={setFace} m={m} />
        </header>
        {list.length > 0 && <Tabs list={list} cur={cur} set={set} className="p3-tabs" />}
      </section>
      <section className="p3-band">
        <StatRules m={m} className="p3-rules" />
        <Medallion m={m} face={face} />
        <Logos m={m} className="p3-logos" />
      </section>
      <Dossier m={m} face={face} tone="dark" />
    </article>
  );
}

"use client";
// ALL STARS D.3 : Personnage « Showcase » consolidé. Composition asymétrique : identité à
// gauche, personnage au centre composé selon ses ressources (en pied, planche, tirage photo),
// palmarès et logos à droite. Le décor vient du grade (motif, lumière, matière). Les pouvoirs
// sont une liste de commandes reliée à la scène existante, cadrée, sans plein écran de rayons.
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import PowerScene from "../../../components/member/PowerScene";
import type { ASMember } from "../data";
import { Dossier, FaceSwitch, Logos, Numero, StatRules, aliasOf, flushOf } from "../d2/parts";
import { Figure, GradeMark, Motif, Name, Photo, lookVars, type Face } from "./look";

type PowerKind = "special" | "bankai" | "domaine";
const POWER_LABEL: Record<PowerKind, string> = { special: "Coup spécial", bankai: "Bankai", domaine: "Extension du territoire" };

export function powersOf(m: ASMember) {
  const out: { kind: PowerKind; nom: string; sens: string; effet: string }[] = [];
  if (m.special) out.push({ kind: "special", nom: m.special.name, sens: "Attaque spéciale", effet: m.special.effect });
  if (m.bankai) out.push({ kind: "bankai", nom: m.bankai.nom, sens: m.bankai.sens, effet: m.bankai.effet });
  if (m.domaine) out.push({ kind: "domaine", nom: m.domaine.nom, sens: m.domaine.sens, effet: m.domaine.effet });
  return out;
}

export function Awards({ m, max = 3, className = "" }: { m: ASMember; max?: number; className?: string }) {
  if (!m.awardsFull.length) return null;
  const rest = m.awardsFull.length - max;
  return (
    <section className={`d3-aw ${className}`} aria-label="Distinctions">
      <h2><b>{m.awardsFull.length}</b> distinction{m.awardsFull.length > 1 ? "s" : ""}</h2>
      <ol>
        {m.awardsFull.slice(0, max).map((a, i) => <li key={i}><b>{a.title}</b>{a.year ? <i>{a.year}</i> : null}</li>)}
      </ol>
      {rest > 0 && <p className="d3-aw__more">et {rest} autre{rest > 1 ? "s" : ""} au palmarès</p>}
    </section>
  );
}

export function PersoShowcase({ m, face, setFace }: { m: ASMember; face: Face; setFace: (f: Face) => void }) {
  const list = powersOf(m);
  const [cur, set] = useState(0);
  const p = list[cur];
  const other: Face = face === "anime" ? "real" : "anime";
  const hasOther = other === "real" ? !!m.real : !!m.anime;
  const set2 = m.powerScenes?.[p?.kind ?? "special"];
  const art = set2?.art ?? (face === "anime" && m.cut && !flushOf(m) ? m.cut.src : null);
  return (
    <article className="p3x" style={lookVars(m)} data-g={m.world} data-face={face}>
      <section className="p3x-hero">
        <div className="p3x-bg" aria-hidden="true"><Motif m={m} className="p3x-motif" /><span className="p3x-light" /></div>
        <header className="p3x-top">
          <Link className="d2-back" href="/studio/all-stars/d3">Toutes les propositions</Link>
          <FaceSwitch face={face} setFace={setFace} m={m} />
        </header>
        <Figure m={m} face={face} eager className="p3x-fig" />
        <div className="p3x-id">
          <p className="p3x-no"><Numero m={m} /><span>{m.generation}</span></p>
          <Name m={m} className="p3x-name" max={118} min={44} k={13.5} />
          {aliasOf(m) && <p className="p3x-alias">dit « {aliasOf(m)} »</p>}
          <GradeMark m={m} className="p3x-grade" />
          <StatRules m={m} className="p3x-rules" />
        </div>
        <aside className="p3x-side">
          {hasOther && (
            <figure className="p3x-other">
              <Photo m={m} kind={other} />
              <figcaption>{other === "real" ? "Réel" : "Anime"}</figcaption>
            </figure>
          )}
          <Awards m={m} />
          <Logos m={m} className="p3x-logos" />
        </aside>
      </section>

      {p && (
        <section className="p3x-pow" aria-label="Pouvoirs">
          <div className="p3x-cmd" role="tablist" aria-label="Pouvoirs">
            <h2>Pouvoirs</h2>
            {list.map((x, i) => (
              <button key={x.kind} type="button" role="tab" aria-selected={cur === i} onClick={() => set(i)} style={{ "--i": i } as CSSProperties}>
                <small>{POWER_LABEL[x.kind]}</small><b>{x.nom}</b>{x.sens && x.kind !== "special" ? <i>{x.sens}</i> : null}
              </button>
            ))}
          </div>
          <div className="p3x-stage" key={`${m.id}-${p.kind}`}>
            <PowerScene kind={p.kind} id={`d3-${p.kind}-${m.id}`} seed={m.id} nom={p.nom} sens={p.sens} effet={p.effet} family={set2?.family} art={art} />
          </div>
        </section>
      )}
      <Dossier m={m} face={face} tone="dark" />
    </article>
  );
}

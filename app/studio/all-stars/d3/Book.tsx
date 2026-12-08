"use client";
// ALL STARS D.3 : Character Databook. Une double page de guide officiel, écrite comme une
// page de magazine plutôt qu'un formulaire : une ligne d'identité au lieu d'un tableau,
// une grande illustration légendée et un tirage de l'autre face, la technique principale en
// grande vignette, la biographie une seule fois, le palmarès daté, les univers favoris en
// rayonnage, les logos en crédits. Mise en page miroir un membre sur deux.
import type { CSSProperties } from "react";
import PowerScene from "../../../components/member/PowerScene";
import type { ASData, ASMember } from "../data";
import { Cover, FitBox, RankGlyph, pad2, pad3 } from "../kit";
import { Logos, StatRules, aliasOf, flushOf } from "../d2/parts";
import { Cutout, Motif, Name, Photo, lookVars, resourceOf, type Face } from "./look";
import { powersOf } from "./Perso";

const KIND_LABEL = { special: "Coup spécial", bankai: "Bankai", domaine: "Extension du territoire" } as const;

export function Databook({ m, data, face }: { m: ASMember; data: ASData; face: Face }) {
  const mirror = m.id % 2 === 0;
  const powers = powersOf(m);
  const [lead, ...others] = powers;
  const res = resourceOf(m, face);
  const otherFace: Face = face === "real" ? "anime" : "real";
  const hasOther = otherFace === "real" ? !!m.real : !!m.anime;
  const bio = m.bio.trim();
  const facts = [
    `N°${pad3(m.no)} · ${m.roman}`,
    `${m.rank} (${m.romaji})`,
    m.generation,
    m.country,
    m.birthday ? `anniversaire le ${m.birthday}` : null,
    m.material,
  ].filter(Boolean) as string[];
  const art = (k: string) => m.powerScenes?.[k as "special"]?.art ?? (m.cut && !flushOf(m) ? m.cut.src : null);
  const [folA, folB] = mirror ? [m.no * 2 + 1, m.no * 2] : [m.no * 2, m.no * 2 + 1];
  return (
    <article className={`b3${mirror ? " is-mirror" : ""}`} style={lookVars(m)} data-g={m.world}>
      <div className="b3-spread">
        <span className="b3-tab" aria-hidden="true"><RankGlyph rank={m.rank} />{m.rank}</span>
        <section className="b3-page b3-a">
          <p className="b3-run"><span>Guilde Otaku · Character Databook</span><span>Fiche {pad3(m.no)}</span></p>
          <header className="b3-head">
            <p className="b3-kick">{m.generation} · {m.rank}</p>
            <Name m={m} className="b3-name" max={88} min={40} k={11} />
            {aliasOf(m) && <p className="b3-alias">dit « {aliasOf(m)} »</p>}
            <p className="b3-facts">{facts.map((f, i) => <span key={i}>{f}</span>)}</p>
          </header>
          <figure className={`b3-fig is-${res}`}>
            <span className="b3-fig__bg" aria-hidden="true"><Motif m={m} /></span>
            {res === "whole" || res === "bust" ? <Cutout m={m} eager className="b3-art" /> : <Photo m={m} kind={res === "photo" ? "real" : "anime"} eager className="b3-art" />}
            {hasOther && (
              <span className="b3-print"><Photo m={m} kind={otherFace} /><i>{otherFace === "real" ? "En vrai" : "Version anime"}</i></span>
            )}
            <figcaption><b>Fig. 1</b>{res === "photo" ? `${m.first}, en vrai.` : `${m.first}, version anime${m.series ? `, d’après ${m.series.title}` : ""}.`}</figcaption>
          </figure>
          {m.works.length > 0 && (
            <section className="b3-works">
              <h2>Univers favoris</h2>
              <ul>{m.works.slice(0, 8).map((w, i) => <li key={i}><Cover src={w.cover} title={w.title} /><span>{w.title}{w.year ? <i>{w.year}</i> : null}</span></li>)}</ul>
            </section>
          )}
          <p className="b3-folio">{pad2(folA)}</p>
        </section>

        <section className="b3-page b3-b">
          <p className="b3-run"><span>{m.rank} · {m.romaji}</span><span>Semaine {data.week}</span></p>
          {lead && (
            <section className="b3-tech">
              <h2>Techniques</h2>
              <figure className="b3-lead">
                <div className="b3-vig"><FitBox w={800} h={480} max={800}><PowerScene kind={lead.kind} id={`b3-${lead.kind}-${m.id}`} seed={m.id} nom={lead.nom} sens={lead.sens} effet={lead.effet} family={m.powerScenes?.[lead.kind]?.family} art={art(lead.kind)} /></FitBox></div>
                <figcaption><small>{KIND_LABEL[lead.kind]}</small><b>{lead.nom}</b>{lead.sens && lead.kind !== "special" ? <i>{lead.sens}</i> : null}<span>{lead.effet}</span></figcaption>
              </figure>
              {others.length > 0 && (
                <ol className="b3-more">
                  {others.map((p) => (
                    <li key={p.kind}>
                      <div className="b3-vig is-small"><FitBox w={800} h={480} max={420}><PowerScene kind={p.kind} id={`b3-${p.kind}-${m.id}`} seed={m.id} nom={p.nom} sens={p.sens} effet={p.effet} family={m.powerScenes?.[p.kind]?.family} art={art(p.kind)} /></FitBox></div>
                      <p><small>{KIND_LABEL[p.kind]}</small><b>{p.nom}</b>{p.sens ? <i>{p.sens}</i> : null}<span>{p.effet}</span></p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
          <div className="b3-cols">
            <section className="b3-bio">
              <h2>Biographie</h2>
              <p><span className="b3-drop">{bio.charAt(0)}</span>{bio.slice(1)}</p>
            </section>
            {m.stats && (
              <section className="b3-cap">
                <h2>Capacités</h2>
                <StatRules m={m} />
                <p className="b3-note">Mesures de la fiche, sur 100.</p>
              </section>
            )}
          </div>
          {m.awardsFull.length > 0 && (
            <section className="b3-aw">
              <h2>Palmarès</h2>
              <ol>{m.awardsFull.map((a, i) => <li key={i} style={{ "--i": i } as CSSProperties}>{a.year ? <i>{a.year}</i> : null}<b>{a.title}</b>{a.description && <span>{a.description}</span>}</li>)}</ol>
            </section>
          )}
          <footer className="b3-credits"><Logos m={m} /></footer>
          <p className="b3-folio">{pad2(folB)}</p>
        </section>
      </div>
    </article>
  );
}


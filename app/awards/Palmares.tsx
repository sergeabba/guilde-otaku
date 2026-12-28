"use client";
// Vitrine de la dernière édition archivée : triplé, duo de l'année, distinctions par famille,
// œuvres et moments cultes, hommage à part. Données : archives officielles uniquement.
import Link from "next/link";
import type { CSSProperties } from "react";
import type { ArchiveEntry } from "../../data/awards-archive";
import { familyOfCategory, CATEGORY_FAMILIES } from "../../lib/awards/families";
import type { EditionShowcase } from "../../lib/awards/showcase";
import type { Face } from "../../lib/face";
import { joinNames } from "../../lib/awards/engine";
import { Emblem, FaceImg, type FaceData } from "./parts";
import { AwardsSeal } from "./identity";

const famOf = (group: string) => CATEGORY_FAMILIES.find((f) => f.id === group) ?? familyOfCategory("");
const WORK_LABEL: Record<string, string> = { anime: "Anime", manga: "Manga", jeu: "Jeu", personnage: "Personnage", musique: "Musique", ost: "OST", autre: "Œuvre" };
const KIND_TAG: Partial<Record<ArchiveEntry["kind"], string>> = { collectif: "Collectif", "co-laureats": "Co-lauréats" };

function names(e: ArchiveEntry) { return joinNames((e.laureates ?? []).map((l) => l.name)); }

function Laureates({ e, faces, face }: { e: ArchiveEntry; faces: Map<number, FaceData>; face: Face }) {
  const ls = e.laureates ?? [];
  const known = ls.filter((l) => typeof l.id === "number" && faces.has(l.id!));
  return (
    <div className="aw-pm-who">
      {known.length > 0 && (
        <span className={`aw-pm-faces n${Math.min(known.length, 3)}`} aria-hidden="true">
          {known.slice(0, 3).map((l) => <FaceImg key={l.id} m={faces.get(l.id!)} face={face} />)}
        </span>
      )}
      <b>{names(e)}</b>
    </div>
  );
}

function Entry({ e, faces, face }: { e: ArchiveEntry; faces: Map<number, FaceData>; face: Face }) {
  const tag = KIND_TAG[e.kind];
  return (
    <li className={`aw-pm-item is-${e.kind}`}>
      <p className="aw-pm-cat">{e.category}{tag && <i>{tag}</i>}</p>
      {e.kind === "moment" && e.moment && <blockquote className="aw-pm-moment">« {e.moment} »</blockquote>}
      {e.kind === "oeuvre" && e.works && (
        <ul className="aw-pm-works">
          {e.works.map((w) => <li key={w.title}><span>{WORK_LABEL[w.type] ?? "Œuvre"}</span><b>{w.title}</b></li>)}
        </ul>
      )}
      {e.laureates?.length ? <Laureates e={e} faces={faces} face={face} /> : null}
      {e.note && <p className="aw-pm-note">{e.note}</p>}
    </li>
  );
}

export default function Palmares({ s, faces, face }: { s: EditionShowcase; faces: Map<number, FaceData>; face: Face }) {
  const star = s.multiples[0];
  const starFace = star ? faces.get(star.laureate.id) : undefined;
  const duoIds = (s.duo?.laureates ?? []).map((l) => l.id).filter((x): x is number => typeof x === "number");
  return (
    <section className="aw-band aw-pm" id={`palmares-${s.year}`} aria-labelledby="aw-pm-title">
      <div className="aw-wrap">
        <div className="aw-band-head">
          <div>
            <p className="aw-kicker">Archives officielles</p>
            <h2 id="aw-pm-title" className="aw-h2">Palmarès {s.year}</h2>
            <p className="aw-small">{s.total} distinctions remises lors de la cérémonie {s.year}, telles que l&apos;organisation les a confirmées.</p>
          </div>
        </div>

        {(star || s.duo) && (
          <div className="aw-pm-top" data-gk-motion="reveal">
            {star && (
              <article className="aw-pm-star" style={{ "--acc": starFace?.accent ?? "#e8b84a" } as CSSProperties}>
                <div className="aw-pm-star-art">
                  <FaceImg m={starFace} face={face} className="aw-pm-star-face" />
                  <span className="aw-pm-stamp" aria-hidden="true">{star.categories.length === 3 ? "Triplé" : `${star.categories.length} titres`}</span>
                </div>
                <div className="aw-pm-star-copy">
                  <p className="aw-pm-kick">{star.categories.length === 3 ? "Triple lauréat" : "Lauréat multiple"} {s.year}</p>
                  <h3>{star.laureate.name}</h3>
                  <ol className="aw-pm-titles">
                    {star.categories.map((c, k) => (
                      <li key={c} style={{ "--k": k } as CSSProperties}>
                        <AwardsSeal accent={k === 0 ? "#c9a84c" : "#e8b84a"} metal="gold" ring={false} className="aw-pm-mini" />
                        <b>{c}</b>
                      </li>
                    ))}
                  </ol>
                  <Link prefetch={false} className="aw-btn" href={`/membres/${star.laureate.id}`}>Voir sa fiche</Link>
                </div>
              </article>
            )}
            {s.duo && (
              <article className="aw-pm-duo" style={{ "--fam": famOf("relations").color } as CSSProperties}>
                <div className="aw-pm-duo-art" aria-hidden="true">
                  {duoIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}
                  <span className="aw-pm-duo-link"><Emblem name="liens" /></span>
                </div>
                <p className="aw-pm-kick"><span lang="ja-Latn">Kizuna</span> {s.duo.category} {s.year}</p>
                <h3>{names(s.duo)}</h3>
                <p className="aw-small">Une seule candidature, deux lauréats.</p>
              </article>
            )}
          </div>
        )}

        <div className="aw-pm-fams">
          {s.groups.map(({ group, items }) => {
            const f = famOf(group);
            return (
              <section key={group} className="aw-pm-fam" aria-labelledby={`aw-pm-${group}`} style={{ "--fam": f.color, "--fam-ink": f.ink } as CSSProperties}>
                <header className="aw-pm-fam-head">
                  <span className="aw-pm-fam-emb"><Emblem name={f.emblem} /></span>
                  <h3 id={`aw-pm-${group}`}><span lang="ja-Latn">{f.romaji}</span>{f.label}</h3>
                  <span className="aw-pm-count" aria-label={`${items.length} distinctions`}>{items.length}</span>
                </header>
                <ol className="aw-pm-list">{items.map((e) => <Entry key={e.id} e={e} faces={faces} face={face} />)}</ol>
              </section>
            );
          })}
        </div>

        {s.hommage.map((e) => {
          const id = e.laureates?.[0]?.id;
          return (
            <article key={e.id} className="aw-pm-hommage" aria-labelledby={`aw-pm-${e.id}`}>
              <span className="aw-pm-laurel"><Emblem name="laurier" /></span>
              {typeof id === "number" && faces.has(id) && <FaceImg m={faces.get(id)} face={face} className="aw-pm-hommage-face" />}
              <div>
                <p className="aw-pm-kick"><span lang="ja-Latn">Kenshō</span> Hommage {s.year}</p>
                <h3 id={`aw-pm-${e.id}`}>{e.category}</h3>
                <p className="aw-pm-hommage-name">{names(e)}</p>
                <p className="aw-small">Distinction honorifique de la Guilde, remise sans scrutin.</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

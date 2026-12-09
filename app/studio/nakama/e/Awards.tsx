"use client";
// Direction E, Awards : une identité d'événement (rideau, cocarde tressée aux couleurs des
// grades, billet, programme de théâtre), pas une bannière. Tout est réel : l'état de
// l'édition vient de la projection publique des Awards, les lauréats du Hall of Fame.
// Aucune catégorie 2026 n'est créée ni affichée ici.
import type { CSSProperties } from "react";
import type { NCData } from "../data";
import { hallVolumes } from "../logic";
import { nm } from "../parts";
import { Curtain, Rosette } from "./art";
import { Who, castOf, hasWhole } from "./kit";
import { eHref, type EFace } from "./nav";

export interface EEdition { title: string; year: number; phase: string; tagline: string }

const PHASES: { id: string[]; label: string }[] = [
  { id: ["soon"], label: "Annonce" },
  { id: ["nominations"], label: "Nominations" },
  { id: ["voting", "paused"], label: "Vote" },
  { id: ["closed"], label: "Cérémonie" },
  { id: ["results", "archived"], label: "Palmarès" },
];

export default function Awards({ data, face, edition, archives }: { data: NCData; face: EFace; edition: EEdition | null; archives: number }) {
  const vols = hallVolumes(data.hall).filter((v) => v.year !== null);
  // Scène : le volume daté le plus fourni parmi les deux plus récents (le palmarès le plus récent
  // qui remplit vraiment une scène), sinon le plus récent.
  const stageVol = [...vols.slice(0, 2)].sort((a, b) => b.entries.length - a.entries.length)[0] ?? vols[0];
  const laureates = stageVol ? [...new Set(stageVol.entries.flatMap((e) => e.memberIds))].slice(0, 5) : [];
  const colors = data.grades.map((g) => g.accent);
  const cur = edition ? PHASES.findIndex((p) => p.id.includes(edition.phase)) : -1;
  return (
    <main className="e-aw">
      <section className="e-aw__stage" aria-labelledby="e-aw-t">
        <Curtain className="e-aw__curtain" />
        <div className="e-aw__mark">
          <Rosette colors={colors} label="Cocarde des Guilde Otaku Awards, aux couleurs des grades" className="e-aw__rosette" />
          <h1 id="e-aw-t" className="e-aw__word"><span>Guilde Otaku</span><b>Awards</b></h1>
          <p className="e-aw__line">La cérémonie de la Guilde, votée par ses membres.</p>
        </div>
        <ul className="e-aw__cast" aria-label={stageVol ? `Lauréats ${stageVol.year} sur scène` : "Lauréats"}>
          {laureates.map((id, i) => {
            const c = castOf(data, id);
            const whole = face === "anime" && hasWhole(c);
            const n = data.names[id];
            return (
              <li key={id} className={whole ? "is-whole" : face === "anime" && c?.cut ? "is-bust" : "is-pic"} style={{ "--i": i, "--acc": n?.accent } as CSSProperties}>
                <span className="e-aw__spot" aria-hidden="true" />
                <Who data={data} id={id} face={face} className="e-aw__who" />
                <span className="e-aw__tag">{nm(n?.name ?? "")}</span>
              </li>
            );
          })}
        </ul>
        <span className="e-aw__floor" aria-hidden="true" />
      </section>

      <section className="e-aw__ticket" aria-labelledby="e-aw-ed">
        <div className="e-ticket">
          <p className="e-ticket__k">Billet d&apos;entrée</p>
          {edition ? (
            <>
              <h2 id="e-aw-ed">{edition.title}</h2>
              {edition.tagline && <p>{edition.tagline}</p>}
            </>
          ) : (
            <>
              <h2 id="e-aw-ed">Aucune édition ouverte</h2>
              <p>Les catégories, les nommés et les dates seront annoncés par l&apos;administration de la Guilde. Rien n&apos;est publié pour l&apos;instant.</p>
            </>
          )}
          <ol className="e-ticket__steps" aria-label="Déroulé d'une édition">
            {PHASES.map((p, i) => <li key={p.label} aria-current={i === cur ? "step" : undefined} className={cur >= 0 && i < cur ? "is-done" : ""}>{p.label}</li>)}
          </ol>
          <p className="e-ticket__stub"><span>{edition ? `Édition ${edition.year}` : "Édition à venir"}</span><span>{archives ? `${archives} édition${archives > 1 ? "s" : ""} archivée${archives > 1 ? "s" : ""}` : "Aucune archive"}</span></p>
          <a className="e-btn" href="/awards">Page des Awards</a>
        </div>
      </section>

      {stageVol && (
        <section className="e-prog" aria-labelledby="e-prog-t">
          <header>
            <p className="e-k">Programme</p>
            <h2 id="e-prog-t">La distribution {stageVol.year}</h2>
            <p>Les distinctions {stageVol.year} inscrites dans les fiches de la Guilde, telles qu&apos;elles sont écrites.</p>
          </header>
          <ol className="e-prog__list">
            {stageVol.entries.map((e) => (
              <li key={e.key}>
                <span className="e-prog__role">{e.title}</span>
                <span className="e-prog__dots" aria-hidden="true" />
                <span className="e-prog__who">
                  {e.memberIds.map((id) => (
                    <span key={id} style={{ "--acc": data.names[id]?.accent } as CSSProperties}>
                      <Who data={data} id={id} face={face} cutOk={false} className="e-prog__pic" />
                      {nm(data.names[id]?.name ?? "")}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
          <p className="e-prog__more">
            {vols.map((v) => <a key={v.year} href={eHref({ s: "hall", v: String(v.year), face })}>Volume {v.year}</a>)}
            <a href={eHref({ s: "hall", face })}>Toute la bibliothèque du Hall of Fame</a>
          </p>
        </section>
      )}
    </main>
  );
}

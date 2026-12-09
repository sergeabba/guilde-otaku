"use client";
// Direction E, Hall of Fame : une bibliothèque. Un volume par année (les distinctions non
// datées en hors-série), une tranche de couleur chacun ; la couverture est composée avec les
// lauréats ; le volume s'ouvre sur un sommaire puis une double page par distinction : portrait
// à gauche, distinction et historique du lauréat à droite. Tout vient des fiches.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { HallEntry } from "../../../../lib/awards/hall";
import type { NCData } from "../data";
import { hallVolumes } from "../logic";
import { Pic, nm } from "../parts";
import { Shelf } from "./art";
import { Who, castOf, hasWhole } from "./kit";
import { VOLUME_INKS, eHref, type EFace } from "./nav";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

interface Vol { key: string; year: number | null; entries: HallEntry[]; no: string; ink: string; people: number[] }

function useVolumes(data: NCData): Vol[] {
  return useMemo(() => {
    const raw = hallVolumes(data.hall);
    const dated = raw.filter((v) => v.year !== null).sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
    return raw.map((v, i) => ({
      key: v.year === null ? "hs" : String(v.year),
      year: v.year,
      entries: v.entries,
      no: v.year === null ? "Hors-série" : `Volume ${ROMAN[dated.indexOf(v)] ?? dated.indexOf(v) + 1}`,
      ink: VOLUME_INKS[i % VOLUME_INKS.length],
      people: [...new Set(v.entries.flatMap((e) => e.memberIds))],
    }));
  }, [data.hall]);
}

export default function Hall({ data, face, vol, page }: { data: NCData; face: EFace; vol: string | null; page: number }) {
  const vols = useVolumes(data);
  const [sel, setSel] = useState(vols.find((v) => v.key === vol)?.key ?? vols[0]?.key ?? "");
  const [open, setOpen] = useState(!!vol && vols.some((v) => v.key === vol));
  const [pg, setPg] = useState(page);
  const v = vols.find((x) => x.key === sel) ?? vols[0];
  const last = v ? v.entries.length : 0;

  // L'état du livre reste dans l'URL (lien partageable), sans recharger la page.
  useEffect(() => {
    if (!v) return;
    const href = open ? eHref({ s: "hall", v: v.key, p: pg, face }) : eHref({ s: "hall", face });
    window.history.replaceState(null, "", href);
  }, [open, pg, v, face]);

  const go = useCallback((n: number) => setPg(Math.max(0, Math.min(last, n))), [last]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(pg + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(pg - 1); }
    if (e.key === "Escape") setOpen(false);
  };

  if (!v) return <main className="e-hall"><p className="e-none">Aucune distinction inscrite pour l&apos;instant.</p></main>;
  const total = data.hall.length;

  return (
    <main className={`e-hall${open ? " is-open" : ""}`} style={{ "--vol": v.ink } as CSSProperties}>
      <header className="e-hall__head">
        <p className="e-k">Bibliothèque de la Guilde</p>
        <h1>Hall of Fame</h1>
        <p>{vols.length} volumes, {total} distinctions réellement inscrites dans les fiches. Choisissez un volume, puis ouvrez-le.</p>
      </header>

      <div className="e-hall__room">
        <div className="e-shelfrow">
          <ul className="e-shelfrow__list" aria-label="Volumes">
          {vols.map((x) => (
            <li key={x.key}><button type="button" className="e-spine" aria-pressed={x.key === v.key}
              style={{ "--vol": x.ink, "--w": Math.min(118, 58 + x.entries.length * 6) } as CSSProperties}
              onClick={() => { setSel(x.key); setPg(0); setOpen(false); }}>
              <span className="e-spine__top">{x.year ?? "HS"}</span>
              <span className="e-spine__t">Hall of Fame</span>
              <span className="e-spine__no">{x.no}</span>
              <span className="e-spine__n">{x.entries.length}</span>
            </button></li>
          ))}
          </ul>
          <Shelf className="e-shelfrow__plank" />
        </div>

        <div className="e-book" data-open={open ? "1" : "0"}>
          <Cover v={v} data={data} face={face} onOpen={() => { setOpen(true); setPg(0); }} open={open} />
          {open && (
            <div className="e-spread" tabIndex={0} onKeyDown={onKey} aria-label={`${v.no}, double page ${pg + 1} sur ${last + 1}`} aria-live="polite">
              {pg === 0 ? <Contents v={v} data={data} face={face} go={go} /> : <Page v={v} e={v.entries[pg - 1]} n={pg} data={data} face={face} />}
              <nav className="e-spread__nav" aria-label="Pages">
                <button type="button" onClick={() => go(pg - 1)} disabled={pg === 0}>Page précédente</button>
                <span>{pg === 0 ? "Sommaire" : `${pg} / ${last}`}</span>
                <button type="button" onClick={() => go(pg + 1)} disabled={pg === last}>Page suivante</button>
                <button type="button" className="is-close" onClick={() => setOpen(false)}>Refermer</button>
              </nav>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

/** Couverture composée : grande année, lauréats qui débordent sur le titre, nombre réel. */
function Cover({ v, data, face, onOpen, open }: { v: Vol; data: NCData; face: EFace; onOpen: () => void; open: boolean }) {
  const ppl = v.people.slice(0, 4);
  return (
    <div className="e-cover-book" data-open={open ? "1" : "0"}>
      <div className="e-cover-book__face">
        <b className="e-cover-book__year" aria-hidden="true">{v.year ?? "HS"}</b>
        <ul className="e-cover-book__ppl" aria-hidden="true">
          {ppl.map((id, i) => {
            const c = castOf(data, id);
            const kind = face === "anime" && c?.cut ? (hasWhole(c) ? "is-whole" : "is-bust") : "is-pic";
            return <li key={id} className={kind} style={{ "--i": i, "--n": ppl.length, "--acc": data.names[id]?.accent } as CSSProperties}><Who data={data} id={id} face={face} /></li>;
          })}
        </ul>
        <p className="e-cover-book__series">Guilde Otaku</p>
        <h2 className="e-cover-book__t">Hall of Fame</h2>
        <p className="e-cover-book__no">{v.no}{v.year ? ` · ${v.year}` : " · distinctions non datées"}</p>
        <p className="e-cover-book__n">{v.entries.length} distinction{v.entries.length > 1 ? "s" : ""} · {v.people.length} lauréat{v.people.length > 1 ? "s" : ""}</p>
      </div>
      {!open && <button type="button" className="e-btn e-cover-book__open" onClick={onOpen}>Ouvrir le volume</button>}
    </div>
  );
}

/** Sommaire : page de titre sous papier calque, index numéroté des distinctions. */
function Contents({ v, data, face, go }: { v: Vol; data: NCData; face: EFace; go: (n: number) => void }) {
  return (
    <div className="e-pages">
      <section className="e-page e-page--title">
        <div className="e-calque" aria-hidden="true"><b>{v.year ?? "HS"}</b></div>
        <p className="e-k">{v.no}</p>
        <h2>{v.year ? `L'année ${v.year}` : "Hors-série"}</h2>
        <p>{v.year ? `Toutes les distinctions de ${v.year} inscrites dans les fiches des membres.` : "Les distinctions inscrites sans année."}</p>
      </section>
      <section className="e-page e-page--index">
        <h3 className="e-k">Sommaire</h3>
        <ol>
          {v.entries.map((e, i) => (
            <li key={e.key}>
              <button type="button" onClick={() => go(i + 1)}>
                <span className="e-idx__no">{String(i + 1).padStart(2, "0")}</span>
                <span className="e-idx__pics">{e.memberIds.slice(0, 3).map((id) => <Who key={id} data={data} id={id} face={face} cutOk={false} />)}</span>
                <span className="e-idx__t">{e.title}</span>
                <span className="e-idx__who">{e.memberIds.map((id) => data.names[id]?.first || data.names[id]?.name).join(", ")}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Double page d'une distinction : portrait(s) à gauche, distinction et historique à droite. */
function Page({ v, e, n, data, face }: { v: Vol; e: HallEntry; n: number; data: NCData; face: EFace }) {
  const ids = e.memberIds;
  const history = ids.map((id) => ({ id, list: data.hall.filter((x) => x.key !== e.key && x.memberIds.includes(id)) }));
  return (
    <div className="e-pages">
      <section className={`e-page e-page--art n${Math.min(ids.length, 3)}`}>
        {ids.slice(0, 3).map((id, i) => {
          const c = castOf(data, id);
          const kind = face === "anime" && c?.cut ? (hasWhole(c) ? "is-whole" : "is-bust") : "is-pic";
          return <span key={id} className={`e-page__who ${kind}`} style={{ "--i": i, "--acc": data.names[id]?.accent } as CSSProperties}><Who data={data} id={id} face={face} eager /></span>;
        })}
        <p className="e-page__cap">{ids.map((id) => data.names[id]?.name).join(" · ")}</p>
      </section>
      <section className="e-page e-page--text">
        <b className="e-page__no" aria-hidden="true">{String(n).padStart(2, "0")}</b>
        {face === "anime" && data.names[ids[0]]?.real && (
          <figure className="e-page__photo">
            <Pic m={data.names[ids[0]]} face="real" />
            <figcaption>{ids.length > 1 ? `${data.names[ids[0]]?.first || data.names[ids[0]]?.name}, en vrai` : "En vrai"}</figcaption>
          </figure>
        )}
        <p className="e-k">{v.no}{e.year ? ` · ${e.year}` : ""}{e.collective ? " · distinction collective" : ""}</p>
        <h2 className="e-page__t">{e.title}</h2>
        {e.description && <p className="e-page__d">{e.description}</p>}
        <ul className="e-page__laur">
          {ids.map((id) => {
            const nmr = data.names[id];
            const inCast = !!castOf(data, id);
            return (
              <li key={id} style={{ "--acc": nmr?.accent } as CSSProperties}>
                <a href={inCast ? eHref({ s: "perso", m: id, face }) : `/membres/${id}`}>{nm(nmr?.name ?? "")}</a>
                <span>{nmr?.rank}</span>
              </li>
            );
          })}
        </ul>
        <div className="e-page__hist">
          <h3 className="e-k">Distinctions historiques</h3>
          {history.map((h) => (
            <div key={h.id}>
              {ids.length > 1 && <p className="e-page__hn">{data.names[h.id]?.first || data.names[h.id]?.name}</p>}
              {h.list.length ? (
                <ol>{h.list.map((x) => <li key={x.key}><i>{x.year ?? "Non daté"}</i>{x.title}</li>)}</ol>
              ) : <p className="e-none">Aucune autre distinction inscrite.</p>}
            </div>
          ))}
        </div>
        <p className="e-page__src">{e.yearFrom === "intitule" ? "Année lue dans l'intitulé de la distinction." : e.yearFrom === "fiche" ? "Année inscrite dans la fiche." : "Distinction non datée."}</p>
      </section>
    </div>
  );
}

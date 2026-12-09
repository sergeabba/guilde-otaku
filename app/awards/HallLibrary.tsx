"use client";
// Hall of Fame : la bibliothèque des légendes. Une étagère de volumes annuels (le plus ancien est
// le volume I, les distinctions sans année forment le hors-série). Un volume s'ouvre comme un
// livre : couverture à la couleur de l'édition, sommaire, une page par distinction, dos.
// Les pages se tournent (boutons, flèches du clavier, balayage). Vues « Collections » : par
// membre et par distinction. Tout vient des fiches : aucun lauréat, aucune année n'est ajouté.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { hallYears, type HallEntry } from "../../lib/awards/hall";
import { lineageKey } from "../../lib/awards/lineage";
import { editionInk } from "../../lib/awards/seal";
import { AwardsSeal } from "./identity";
import { FaceImg, type FaceData } from "./parts";
import type { Face } from "./face";

const ROMAN: [string, number][] = [["M", 1000], ["CM", 900], ["D", 500], ["CD", 400], ["C", 100], ["XC", 90], ["L", 50], ["XL", 40], ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]];
export function roman(n: number): string {
  let out = "";
  for (const [r, v] of ROMAN) while (n >= v) { out += r; n -= v; }
  return out;
}

const isBallon = (h: HallEntry) => lineageKey(h.title) === lineageKey("Ballon d'Or");

function Names({ ids, faces }: { ids: number[]; faces: Map<number, FaceData> }) {
  return (
    <>
      {ids.map((id, i) => {
        const m = faces.get(id);
        return <span key={id}>{i > 0 && (i === ids.length - 1 ? " et " : ", ")}{m ? <Link href={`/membres/${id}`}>{m.name}</Link> : "Membre"}</span>;
      })}
    </>
  );
}

function Portraits({ ids, faces, face }: { ids: number[]; faces: Map<number, FaceData>; face: Face }) {
  return (
    <span className={`aw-art aw-art-multi n${Math.min(4, ids.length)}`}>
      {ids.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}
    </span>
  );
}

interface Volume { key: string; year: number | null; no: number | null; entries: HallEntry[]; ink: { color: string; name: string } }

type Page =
  | { t: "cover" }
  | { t: "toc" }
  | { t: "entry"; h: HallEntry; n: number }
  | { t: "back" };

function pagesOf(v: Volume): Page[] {
  // Le Ballon d'Or ouvre le volume, puis l'ordre des fiches (intitulé).
  const sorted = [...v.entries].sort((a, b) => Number(isBallon(b)) - Number(isBallon(a)) || a.title.localeCompare(b.title, "fr"));
  return [{ t: "cover" }, { t: "toc" }, ...sorted.map((h, i) => ({ t: "entry" as const, h, n: i + 1 })), { t: "back" }];
}

function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

function BookPage({ p, v, pages, faces, face, byMember, goto }: {
  p: Page | undefined; v: Volume; pages: Page[]; faces: Map<number, FaceData>; face: Face; byMember: Map<number, HallEntry[]>; goto: (i: number) => void;
}) {
  if (!p) return <div className="aw-page-leaf is-blank" aria-hidden="true" />;
  const title = v.year ? `Les lauréats ${v.year}` : "Distinctions non datées";
  const label = v.no ? `Volume ${roman(v.no)}` : "Hors-série";
  if (p.t === "cover") {
    const star = v.entries.find(isBallon);
    return (
      <div className="aw-page-leaf is-cover">
        <div className="aw-cover-top">
          <span>Hall of Fame</span>
          <span>{v.ink.name}</span>
        </div>
        <AwardsSeal accent={v.ink.color} year={v.year} className="aw-cover-seal" />
        <p className="aw-cover-vol">{label}</p>
        <h4 className="aw-cover-title">{v.year ?? "HS"}</h4>
        <p className="aw-cover-sub">{title}</p>
        {star && (
          <p className="aw-cover-star">
            <span>À la une</span>
            <Names ids={star.memberIds} faces={faces} />, {star.title.replace(/\s+/g, " ")}
          </p>
        )}
      </div>
    );
  }
  if (p.t === "toc") {
    return (
      <div className="aw-page-leaf is-toc">
        <p className="aw-kicker">Sommaire</p>
        <h4>{title}</h4>
        <ol>
          {pages.map((q, i) => q.t === "entry" ? (
            <li key={q.h.key}>
              <button type="button" onClick={() => goto(i)}>
                <b>{q.h.title}</b>
                <span className="aw-toc-dots" aria-hidden="true" />
                <i>p. {i + 1}</i>
              </button>
              <small><Names ids={q.h.memberIds} faces={faces} /></small>
            </li>
          ) : null)}
        </ol>
      </div>
    );
  }
  if (p.t === "back") {
    return (
      <div className="aw-page-leaf is-back">
        <AwardsSeal accent={v.ink.color} year={v.year} ring={false} className="aw-back-seal" />
        <p>Fin du {v.no ? `volume ${roman(v.no)}` : "hors-série"}</p>
        <small>{v.entries.length} distinction{v.entries.length > 1 ? "s" : ""}, telles qu&apos;inscrites sur les fiches de la Guilde.</small>
      </div>
    );
  }
  const h = p.h;
  const gold = isBallon(h);
  const others = [...new Map(h.memberIds.flatMap((id) => byMember.get(id) ?? []).filter((o) => o.key !== h.key).map((o) => [o.key, o])).values()]
    .sort((a, b) => (b.year ?? -1) - (a.year ?? -1));
  return (
    <div className={`aw-page-leaf is-entry${gold ? " is-gold" : ""}`}>
      <p className="aw-kicker">{label} · {String(p.n).padStart(2, "0")}</p>
      <Portraits ids={h.memberIds} faces={faces} face={face} />
      <h4 className="aw-entry-title">{h.title}</h4>
      <p className="aw-entry-who"><Names ids={h.memberIds} faces={faces} /></p>
      {h.description && <p className="aw-small">{h.description}</p>}
      {others.length > 0 && (
        <div className="aw-history">
          <span>Autres distinctions</span>
          <ul>{others.slice(0, 4).map((o) => <li key={o.key}><i>{o.year ?? "HS"}</i>{o.title}</li>)}</ul>
        </div>
      )}
      {h.memberIds.length === 1 && <Link className="aw-link" href={`/membres/${h.memberIds[0]}`}>Ouvrir la fiche</Link>}
    </div>
  );
}

function Book({ v, faces, face, byMember, onClose }: { v: Volume; faces: Map<number, FaceData>; face: Face; byMember: Map<number, HallEntry[]>; onClose: () => void }) {
  const pages = useMemo(() => pagesOf(v), [v]);
  const wide = useWide();
  const step = wide ? 2 : 1;
  // En double page, la couverture est seule à droite : les paires suivantes sont (1,2), (3,4)...
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  const [turn, setTurn] = useState(0);
  const touch = useRef<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const norm = useCallback((i: number) => (wide ? (i === 0 ? 0 : i % 2 === 1 ? i : i - 1) : i), [wide]);
  const cur = norm(at);
  const last = norm(pages.length - 1);
  const go = useCallback((d: 1 | -1) => {
    const n = d > 0 ? (wide && cur === 0 ? 1 : cur + step) : (wide && cur === 1 ? 0 : cur - step);
    if (n < 0 || n > last) return;
    setDir(d > 0 ? "next" : "prev");
    setTurn((t) => t + 1);
    setAt(n);
  }, [cur, wide, step, last]);
  const goto = useCallback((i: number) => { setDir(i > cur ? "next" : "prev"); setTurn((t) => t + 1); setAt(norm(i)); }, [cur, norm]);

  useEffect(() => { root.current?.focus({ preventScroll: true }); }, [v.key]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "Escape") onClose();
  };
  const left = wide ? (cur === 0 ? null : pages[cur]) : null;
  const right = wide ? (cur === 0 ? pages[0] : pages[cur + 1]) : pages[cur];
  const pos = wide ? (cur === 0 ? "Couverture" : `Pages ${cur + 1} et ${Math.min(cur + 2, pages.length)} sur ${pages.length}`) : `Page ${cur + 1} sur ${pages.length}`;

  return (
    <div
      ref={root}
      className="aw-book"
      tabIndex={-1}
      onKeyDown={onKey}
      style={{ "--vol": v.ink.color } as CSSProperties}
      aria-roledescription="livre"
      aria-label={`${v.no ? `Volume ${roman(v.no)}` : "Hors-série"} du Hall of Fame`}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const x = touch.current; touch.current = null;
        if (x == null) return;
        const dx = e.changedTouches[0].clientX - x;
        if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className={`aw-spread${wide && cur === 0 ? " is-closed" : ""}`} data-dir={dir ?? undefined} key={turn}>
        {wide && <div className="aw-leaf is-left">{left ? <BookPage p={left} v={v} pages={pages} faces={faces} face={face} byMember={byMember} goto={goto} /> : null}</div>}
        <div className="aw-leaf is-right"><BookPage p={right} v={v} pages={pages} faces={faces} face={face} byMember={byMember} goto={goto} /></div>
      </div>
      <div className="aw-book-bar">
        <button type="button" className="aw-icon-btn" onClick={() => go(-1)} disabled={cur === 0} aria-label="Page précédente"><ChevronLeft size={20} aria-hidden="true" /></button>
        <span className="aw-book-pos" aria-live="polite">{pos}</span>
        <button type="button" className="aw-icon-btn" onClick={() => go(1)} disabled={cur >= last} aria-label="Page suivante"><ChevronRight size={20} aria-hidden="true" /></button>
        <button type="button" className="aw-icon-btn aw-book-close" onClick={onClose} aria-label="Refermer le volume"><X size={18} aria-hidden="true" /></button>
      </div>
    </div>
  );
}

export default function HallLibrary({ entries, faces, face }: { entries: HallEntry[]; faces: Map<number, FaceData>; face: Face }) {
  const years = useMemo(() => hallYears(entries), [entries]);
  const dated = years.filter((y): y is number => y !== null).sort((a, b) => a - b);
  const volumes: Volume[] = useMemo(() => [...dated.map((y) => y), ...(years.includes(null) ? [null] : [])].map((y) => ({
    key: y === null ? "hs" : String(y), year: y, no: y === null ? null : dated.indexOf(y) + 1,
    entries: entries.filter((e) => e.year === y), ink: editionInk(y),
  })), [dated, years, entries]);
  const [view, setView] = useState<"library" | "members" | "families">("library");
  const [open, setOpen] = useState<string | null>(null);
  const byMember = useMemo(() => {
    const m = new Map<number, HallEntry[]>();
    for (const e of entries) for (const id of e.memberIds) m.set(id, [...(m.get(id) ?? []), e]);
    return m;
  }, [entries]);
  const people = useMemo(() => [...byMember.entries()]
    .map(([id, list]) => ({ id, m: faces.get(id), list: [...list].sort((a, b) => (b.year ?? -1) - (a.year ?? -1)) }))
    .filter((p): p is { id: number; m: FaceData; list: HallEntry[] } => !!p.m)
    .sort((a, b) => b.list.length - a.list.length || a.m.name.localeCompare(b.m.name, "fr")), [byMember, faces]);
  const families = useMemo(() => {
    const m = new Map<string, HallEntry[]>();
    for (const e of entries) { const k = lineageKey(e.title) || e.family; m.set(k, [...(m.get(k) ?? []), e]); }
    return [...m.values()]
      .map((list) => ({ label: list[0].title.replace(/\b(19|20)\d{2}\b/, "").replace(/\s+/g, " ").trim(), list: [...list].sort((a, b) => (b.year ?? -1) - (a.year ?? -1)) }))
      .sort((a, b) => Number(isBallon(b.list[0])) - Number(isBallon(a.list[0])) || b.list.length - a.list.length || a.label.localeCompare(b.label, "fr"));
  }, [entries]);
  const vol = volumes.find((x) => x.key === open) ?? null;
  const shelfRef = useRef<HTMLUListElement>(null);

  return (
    <section className="aw-band aw-hall" id="hall" aria-labelledby="aw-hall">
      <div className="aw-wrap">
        <div className="aw-band-head">
          <div>
            <p className="aw-kicker">La bibliothèque des légendes</p>
            <h2 id="aw-hall" className="aw-h2">Hall of Fame</h2>
            <p className="aw-small">{entries.length} distinction{entries.length > 1 ? "s" : ""} inscrite{entries.length > 1 ? "s" : ""} sur les fiches de la Guilde, avec leurs intitulés d&apos;origine. Choisis un volume pour l&apos;ouvrir.</p>
          </div>
          {entries.length > 0 && (
            <div className="gk-switch aw-switch" role="group" aria-label="Présentation du Hall of Fame">
              <button type="button" aria-pressed={view === "library"} onClick={() => setView("library")}>Volumes</button>
              <button type="button" aria-pressed={view === "members"} onClick={() => setView("members")}>Par membre</button>
              <button type="button" aria-pressed={view === "families"} onClick={() => setView("families")}>Par distinction</button>
            </div>
          )}
        </div>

        {entries.length === 0 ? <p className="aw-small">Aucune distinction enregistrée pour le moment.</p> : view === "library" ? (
          <>
            <div className="aw-shelf-wrap">
              <ul className="aw-shelf" ref={shelfRef} aria-label="Volumes annuels">
                {volumes.map((v) => (
                  <li key={v.key}>
                    <button
                      type="button"
                      className="aw-tome"
                      aria-pressed={open === v.key}
                      onClick={() => setOpen(open === v.key ? null : v.key)}
                      style={{ "--vol": v.ink.color } as CSSProperties}
                    >
                      <span className="aw-tome-top"><AwardsSeal accent={v.ink.color} ring={false} /></span>
                      <span className="aw-tome-spine">{v.no ? `Volume ${roman(v.no)}` : "Hors-série"} · Hall of Fame</span>
                      <b className="aw-tome-year">{v.year ?? "HS"}</b>
                      <span className="aw-tome-count">{v.entries.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="aw-plank" aria-hidden="true" />
            </div>
            {vol ? <Book key={vol.key} v={vol} faces={faces} face={face} byMember={byMember} onClose={() => { setOpen(null); shelfRef.current?.querySelector<HTMLElement>(".aw-tome")?.focus(); }} /> : (
              <p className="aw-small aw-shelf-hint">Les volumes sont rangés du plus ancien au plus récent. Le hors-série réunit les distinctions sans année.</p>
            )}
          </>
        ) : view === "members" ? (
          <ul className="aw-collections">
            {people.map(({ id, m, list }) => (
              <li key={id} className="aw-collection">
                <Link href={`/membres/${id}`} className="aw-collection-id">
                  <span className="aw-art"><FaceImg m={m} face={face} /></span>
                  <span><b>{m.name}</b><small>{list.length} distinction{list.length > 1 ? "s" : ""}</small></span>
                </Link>
                <ol>{list.map((e) => <li key={e.key} style={{ "--vol": editionInk(e.year).color } as CSSProperties}><i>{e.year ?? "HS"}</i>{e.title}</li>)}</ol>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="aw-families">
            {families.map((f) => (
              <li key={f.label} className={`aw-family${isBallon(f.list[0]) ? " is-gold" : ""}`}>
                <h3>{f.label}</h3>
                <ol>
                  {f.list.map((e) => (
                    <li key={e.key} style={{ "--vol": editionInk(e.year).color } as CSSProperties}>
                      <Portraits ids={e.memberIds} faces={faces} face={face} />
                      <span><i>{e.year ?? "Hors-série"}</i><b><Names ids={e.memberIds} faces={faces} /></b></span>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

"use client";
// Hall of Fame : la bibliothèque des légendes. Les volumes annuels sont exposés de face, comme
// des artbooks commémoratifs (le plus ancien est le volume I ; les distinctions sans année forment
// le hors-série). Chaque édition a sa couverture : encre, motif traditionnel, dorure, bande
// (obi). Un volume s'ouvre (la couverture pivote), se feuillette (la feuille suit le doigt ou la
// souris, ou se tourne d'un toucher sur le bord, des flèches ou des boutons) et se referme.
// Pages : page de titre, sommaire cliquable, une page par distinction (portrait, lignée des
// lauréats), colophon. Tout vient des fiches : aucun lauréat, aucune année n'est ajouté.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { ChevronLeft, ChevronRight, LibraryBig, ListOrdered } from "lucide-react";
import { hallYears, multiLabel, multiWinners, type HallEntry } from "../../lib/awards/hall";
import { lineageKey, lineageOf } from "../../lib/awards/lineage";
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
/** Motif de couverture par volume (textures traditionnelles en CSS, voir .aw-cv[data-pat]). */
const PATTERNS = ["seigaiha", "ichimatsu", "shippo", "yagasuri"] as const;
const PATTERN_NAME: Record<string, string> = { seigaiha: "Seigaiha", ichimatsu: "Ichimatsu", shippo: "Shippō", yagasuri: "Yagasuri", kasuri: "Kasuri" };

function Names({ ids, faces, link = true }: { ids: number[]; faces: Map<number, FaceData>; link?: boolean }) {
  return (
    <>
      {ids.map((id, i) => {
        const m = faces.get(id);
        return <span key={id}>{i > 0 && (i === ids.length - 1 ? " et " : ", ")}{m ? (link ? <Link href={`/membres/${id}`}>{m.name}</Link> : m.name) : "Membre"}</span>;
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

interface Volume { key: string; year: number | null; no: number | null; entries: HallEntry[]; ink: { color: string; name: string }; pattern: string }

const volLabel = (v: Volume) => (v.no ? `Volume ${roman(v.no)}` : "Hors-série");
const sortEntries = (list: HallEntry[]) => [...list].sort((a, b) => Number(isBallon(b)) - Number(isBallon(a)) || a.title.localeCompare(b.title, "fr"));

/** Couverture d'un volume : toile à l'encre de l'édition, motif, sceau en dorure, bande obi. */
function Cover({ v, faces }: { v: Volume; faces: Map<number, FaceData> }) {
  const star = v.entries.find(isBallon);
  return (
    <div className="aw-cv" data-pat={v.pattern} style={{ "--vol": v.ink.color } as CSSProperties}>
      <span className="aw-cv-head"><span>Guilde Otaku</span><span>Hall of Fame</span></span>
      <AwardsSeal accent={v.ink.color} year={v.year} metal={star ? "gold" : "ivory"} className="aw-cv-seal" />
      <span className="aw-cv-vol">{volLabel(v)}</span>
      <b className="aw-cv-year">{v.year ?? "HS"}</b>
      <span className="aw-cv-ink">{v.ink.name} · {PATTERN_NAME[v.pattern]}</span>
      <span className="aw-cv-obi">
        {star ? <><small>À la une</small><Names ids={star.memberIds} faces={faces} link={false} /> · {star.title.replace(/\s+/g, " ")}</>
          : <><small>{v.entries.length} distinction{v.entries.length > 1 ? "s" : ""}</small>{v.year ? `Les lauréats ${v.year}` : "Distinctions non datées"}</>}
      </span>
    </div>
  );
}

type Page =
  | { t: "title" }
  | { t: "toc" }
  | { t: "entry"; h: HallEntry; n: number }
  | { t: "colophon" }
  | { t: "blank" };

function pagesOf(v: Volume, wide: boolean): Page[] {
  const ps: Page[] = [{ t: "title" }, { t: "toc" }, ...sortEntries(v.entries).map((h, i) => ({ t: "entry" as const, h, n: i + 1 })), { t: "colophon" }];
  if (wide && ps.length % 2) ps.splice(ps.length - 1, 0, { t: "blank" });
  return ps;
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

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface PageProps { p: Page | undefined; idx: number; v: Volume; pages: Page[]; all: HallEntry[]; faces: Map<number, FaceData>; face: Face; byMember: Map<number, HallEntry[]>; goto: (i: number) => void }

function BookPage({ p, idx, v, pages, all, faces, face, byMember, goto }: PageProps) {
  if (!p || p.t === "blank") return <div className="aw-pg is-blank" aria-hidden="true" />;
  const running = <span className="aw-pg-run" aria-hidden="true">Hall of Fame · {volLabel(v)}{v.year ? ` · ${v.year}` : ""}</span>;
  const folio = <span className="aw-pg-folio" aria-hidden="true">{idx + 1}</span>;
  if (p.t === "title") {
    const star = v.entries.find(isBallon);
    return (
      <div className="aw-pg is-title">
        <AwardsSeal accent={v.ink.color} year={v.year} metal={star ? "gold" : "ivory"} className="aw-pg-seal" />
        <p className="aw-pg-kicker">Guilde Otaku Awards</p>
        <h4 className="aw-pg-h">Hall of Fame</h4>
        <p className="aw-pg-sub">{volLabel(v)}{v.year ? ` · Édition ${v.year}` : " · Distinctions non datées"}</p>
        {star && <p className="aw-pg-star"><span>À la une</span><Names ids={star.memberIds} faces={faces} />, {star.title.replace(/\s+/g, " ")}</p>}
        {v.year != null && multiWinners(v.entries).map((mw) => (
          <p key={mw.memberId} className="aw-pg-star is-multi"><span>{multiLabel(mw.titles.length)}</span><Names ids={[mw.memberId]} faces={faces} /> : {mw.titles.map((t) => t.replace(/\s+/g, " ")).join(" et ")}</p>
        ))}
        {folio}
      </div>
    );
  }
  if (p.t === "toc") {
    return (
      <div className="aw-pg is-toc">
        {running}
        <p className="aw-pg-kicker">Sommaire</p>
        <h4 className="aw-pg-h is-sm">{v.year ? `Les lauréats ${v.year}` : "Distinctions non datées"}</h4>
        <ol>
          {pages.map((q, i) => q.t === "entry" ? (
            <li key={q.h.key} className={isBallon(q.h) ? "is-gold" : undefined}>
              <button type="button" onClick={() => goto(i)} aria-label={`${q.h.title}, page ${i + 1}`}>
                <span className="aw-toc-face">{q.h.memberIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
                <span className="aw-toc-txt"><b>{q.h.title}</b><small><Names ids={q.h.memberIds} faces={faces} link={false} /></small></span>
                <span className="aw-toc-dots" aria-hidden="true" />
                <i>{i + 1}</i>
              </button>
            </li>
          ) : null)}
        </ol>
        {folio}
      </div>
    );
  }
  if (p.t === "colophon") {
    return (
      <div className="aw-pg is-colophon">
        <AwardsSeal accent={v.ink.color} year={v.year} ring={false} className="aw-pg-seal is-sm" />
        <p className="aw-pg-kicker">Colophon</p>
        <p>Guilde Otaku · Hall of Fame · {volLabel(v)}{v.year ? ` · Édition ${v.year}` : ""}</p>
        <p>Encre {v.ink.name}, motif {PATTERN_NAME[v.pattern]}.</p>
        <small>{v.entries.length} distinction{v.entries.length > 1 ? "s" : ""}, telles qu&apos;inscrites sur les fiches de la Guilde.</small>
        {folio}
      </div>
    );
  }
  const h = p.h;
  const gold = isBallon(h);
  const multi = v.year != null && h.memberIds.length === 1 ? multiWinners(v.entries).find((m) => m.memberId === h.memberIds[0]) : undefined;
  const line = lineageOf(h.title, all).filter((o) => o.key !== h.key);
  const others = [...new Map(h.memberIds.flatMap((id) => byMember.get(id) ?? []).filter((o) => o.key !== h.key).map((o) => [o.key, o])).values()]
    .sort((a, b) => (b.year ?? -1) - (a.year ?? -1));
  return (
    <div className={`aw-pg is-entry${gold ? " is-gold" : ""}`}>
      {running}
      <p className="aw-pg-kicker">Distinction {String(p.n).padStart(2, "0")}{multi ? ` · ${multiLabel(multi.titles.length)} ${v.year}` : ""}</p>
      <div className="aw-pg-plate"><Portraits ids={h.memberIds} faces={faces} face={face} /></div>
      <div className="aw-pg-text">
        <h4 className="aw-entry-title">{h.title}</h4>
        <p className="aw-entry-who"><Names ids={h.memberIds} faces={faces} /></p>
        {h.description && <p className="aw-small">{h.description}</p>}
        {line.length > 0 && (
          <div className="aw-pg-line">
            <span>Autres lauréats de cette distinction</span>
            <ul>
              {line.slice(0, 4).map((o) => (
                <li key={o.key} style={{ "--vol": editionInk(o.year).color } as CSSProperties}>
                  <span className="aw-pg-line-art">{o.memberIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
                  <span><i>{o.year ?? "HS"}</i><b><Names ids={o.memberIds} faces={faces} link={false} /></b></span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {others.length > 0 && (
          <div className="aw-history">
            <span>Autres distinctions</span>
            <ul>{others.slice(0, 3).map((o) => <li key={o.key}><i>{o.year ?? "HS"}</i>{o.title}</li>)}</ul>
          </div>
        )}
        {h.memberIds.length === 1 && <Link className="aw-link" href={`/membres/${h.memberIds[0]}`}>Ouvrir la fiche</Link>}
      </div>
      <span className="aw-pg-no" aria-hidden="true">{String(p.n).padStart(2, "0")}</span>
      {folio}
    </div>
  );
}

/** Feuille en train de tourner : `p` de 0 à 1, sens 1 (suivante) ou -1 (précédente). */
interface Turn { dir: 1 | -1; to: number; p: number; drag: boolean }

function Book({ v, all, faces, face, byMember, onClose, volumes, onSwitch }: {
  v: Volume; all: HallEntry[]; faces: Map<number, FaceData>; face: Face; byMember: Map<number, HallEntry[]>; onClose: () => void;
  volumes: Volume[]; onSwitch: (key: string) => void;
}) {
  const wide = useWide();
  const pages = useMemo(() => pagesOf(v, wide), [v, wide]);
  const step = wide ? 2 : 1;
  const [cur, setCur] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  // Couverture : "opening" à l'arrivée, "open" ensuite, "closing" avant de revenir à l'étagère.
  const [cover, setCover] = useState<"opening" | "open" | "closing">(() => (reduced() ? "open" : "opening"));
  const root = useRef<HTMLDivElement>(null);
  const spread = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const drag = useRef<{ x: number; y: number; id: number; w: number; t: number; started: boolean } | null>(null);
  const last = pages.length - step < 0 ? 0 : Math.floor((pages.length - 1) / step) * step;
  const view = Math.min(cur, last);

  useEffect(() => { root.current?.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" }); root.current?.focus({ preventScroll: true }); }, [v.key]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Anime p vers 1 (tourner) ou 0 (annuler), puis valide la page.
  const settle = useCallback((t: Turn, done: boolean) => {
    cancelAnimationFrame(raf.current);
    if (reduced()) { setTurn(null); if (done) setCur(t.to); return; }
    const from = t.p, target = done ? 1 : 0, dur = 520 * Math.max(.35, Math.abs(target - from)), t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      const p = from + (target - from) * e;
      if (k < 1) { setTurn({ ...t, p, drag: false }); raf.current = requestAnimationFrame(tick); }
      else { setTurn(null); if (done) setCur(t.to); }
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const go = useCallback((d: 1 | -1, to?: number) => {
    if (turn || cover !== "open") return;
    const target = to ?? view + d * step;
    if (target < 0 || target > last || target === view) return;
    settle({ dir: d, to: target, p: 0, drag: false }, true);
  }, [turn, cover, view, step, last, settle]);
  const goto = useCallback((i: number) => { const t = wide ? i - (i % 2) : i; if (t !== view) go(t > view ? 1 : -1, t); }, [wide, view, go]);

  const close = useCallback(() => {
    if (reduced()) { onClose(); return; }
    setTurn(null); cancelAnimationFrame(raf.current); setCover("closing");
  }, [onClose]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); goto(1); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  };

  // Geste : la feuille suit le doigt au-delà de 8 px ; un toucher sur le bord tourne la page.
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (turn || cover !== "open" || (e.target as HTMLElement).closest("a, button")) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, w: spread.current?.clientWidth ?? 600, t: performance.now(), started: false };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.started) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 12) drag.current = null; return; }
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      const to = view + dir * step;
      if (to < 0 || to > last) { drag.current = null; return; }
      d.started = true;
      spread.current?.setPointerCapture(e.pointerId);
      setTurn({ dir, to, p: 0, drag: true });
      return;
    }
    setTurn((t) => (t ? { ...t, p: Math.max(0, Math.min(1, (t.dir === 1 ? -dx : dx) / (wide ? d.w * .55 : d.w * .8))) } : t));
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current; drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.started) {
      // Toucher simple : bord droit pour avancer, bord gauche pour reculer.
      const r = spread.current?.getBoundingClientRect(); if (!r) return;
      const x = (e.clientX - r.left) / r.width;
      if (x > .78) go(1); else if (x < .22) go(-1);
      return;
    }
    const speed = Math.abs(e.clientX - d.x) / Math.max(1, performance.now() - d.t);
    setTurn((t) => { if (t) settle(t, t.p > .32 || speed > .6); return t; });
  };

  // Pages visibles : socle (sous la feuille) et feuille qui tourne (recto, verso).
  const L = (i: number) => <BookPage p={pages[i]} idx={i} v={v} pages={pages} all={all} faces={faces} face={face} byMember={byMember} goto={goto} />;
  let baseL: number | null = null, baseR: number, front: number | null = null, back: number | null = null;
  if (wide) {
    baseL = turn ? (turn.dir > 0 ? view : turn.to) : view;
    baseR = turn ? (turn.dir > 0 ? turn.to + 1 : view + 1) : view + 1;
    if (turn) { front = turn.dir > 0 ? view + 1 : view; back = turn.dir > 0 ? turn.to : turn.to + 1; }
  } else {
    baseR = turn ? (turn.dir > 0 ? turn.to : view) : view;
    if (turn) { front = turn.dir > 0 ? view : turn.to; }
  }
  const angle = turn ? (wide ? (turn.dir > 0 ? -180 * turn.p : 180 * turn.p) : (turn.dir > 0 ? -180 * turn.p : -180 * (1 - turn.p))) : 0;
  const done = view / Math.max(1, pages.length - 1);
  const pos = wide ? `Pages ${view + 1} et ${Math.min(view + 2, pages.length)} sur ${pages.length}` : `Page ${view + 1} sur ${pages.length}`;

  return (
    <div
      ref={root}
      className="aw-book"
      data-cover={cover}
      tabIndex={-1}
      onKeyDown={onKey}
      style={{ "--vol": v.ink.color, "--done": done, "--thick": Math.min(16, 4 + v.entries.length) } as CSSProperties}
      aria-roledescription="livre"
      aria-label={`${volLabel(v)} du Hall of Fame`}
    >
      <nav className="aw-book-vols" aria-label="Changer de volume">
        <button type="button" className="aw-book-back" onClick={close}><LibraryBig size={16} aria-hidden="true" /> Retour à l&apos;étagère</button>
        <span className="aw-book-tabs">
          {volumes.map((x) => (
            <button key={x.key} type="button" aria-current={x.key === v.key ? "true" : undefined} style={{ "--vol": x.ink.color } as CSSProperties} onClick={() => x.key !== v.key && onSwitch(x.key)}>
              {x.year ?? "HS"}
            </button>
          ))}
        </span>
      </nav>
      <div className="aw-book-stage">
        <div
          ref={spread}
          className={`aw-spread${wide ? " is-wide" : ""}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => { drag.current = null; setTurn((t) => { if (t) settle(t, false); return t; }); }}
        >
          <span className="aw-edge is-l" aria-hidden="true" />
          <span className="aw-edge is-r" aria-hidden="true" />
          {wide && <div className="aw-leaf is-left">{baseL != null && L(baseL)}</div>}
          <div className="aw-leaf is-right">{L(baseR)}</div>
          {turn && (
            <div className={`aw-sheet ${wide ? (turn.dir > 0 ? "on-right" : "on-left") : "on-full"}`} style={{ transform: `rotateY(${angle}deg)`, "--p": turn.p } as CSSProperties} aria-hidden="true">
              <div className="aw-sheet-face is-front">{front != null && L(front)}</div>
              <div className="aw-sheet-face is-back">{back != null ? L(back) : <div className="aw-pg is-blank" />}</div>
            </div>
          )}
          {cover !== "open" && (
            <div
              className={`aw-book-cover${wide ? " is-wide" : ""}`}
              data-state={cover}
              onAnimationEnd={(e) => { if (e.target !== e.currentTarget) return; if (cover === "opening") setCover("open"); else if (cover === "closing") onClose(); }}
              aria-hidden="true"
            >
              <div className="aw-book-cover-front"><Cover v={v} faces={faces} /></div>
              <div className="aw-book-cover-back" />
            </div>
          )}
        </div>
      </div>
      <div className="aw-book-bar">
        <button type="button" className="aw-icon-btn" onClick={() => go(-1)} disabled={view === 0 || !!turn} aria-label="Page précédente"><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" className="aw-btn aw-btn-ghost aw-book-toc" onClick={() => goto(1)} disabled={!!turn}><ListOrdered size={16} aria-hidden="true" /> Sommaire</button>
        <span className="aw-book-pos" aria-live="polite">{pos}</span>
        <button type="button" className="aw-icon-btn" onClick={() => go(1)} disabled={view >= last || !!turn} aria-label="Page suivante"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
      <p className="aw-book-hint">Fais glisser la page, touche son bord ou utilise les flèches du clavier.</p>
    </div>
  );
}

export default function HallLibrary({ entries, faces, face }: { entries: HallEntry[]; faces: Map<number, FaceData>; face: Face }) {
  const years = useMemo(() => hallYears(entries), [entries]);
  const dated = useMemo(() => years.filter((y): y is number => y !== null).sort((a, b) => a - b), [years]);
  const volumes: Volume[] = useMemo(() => [...dated, ...(years.includes(null) ? [null] : [])].map((y, i) => ({
    key: y === null ? "hs" : String(y), year: y, no: y === null ? null : dated.indexOf(y) + 1,
    entries: entries.filter((e) => e.year === y), ink: editionInk(y),
    pattern: y === null ? "kasuri" : PATTERNS[i % PATTERNS.length],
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
  const lastOpen = useRef<string | null>(null);
  const closeBook = useCallback(() => {
    const k = open; setOpen(null);
    requestAnimationFrame(() => shelfRef.current?.querySelector<HTMLElement>(`[data-vol="${k}"]`)?.focus({ preventScroll: false }));
  }, [open]);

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
          vol ? (
            <Book key={vol.key} v={vol} all={entries} faces={faces} face={face} byMember={byMember} onClose={closeBook} volumes={volumes} onSwitch={(k) => { lastOpen.current = k; setOpen(k); }} />
          ) : (
            <div className="aw-display">
              <ul className="aw-shelf" ref={shelfRef} aria-label="Volumes annuels">
                {volumes.map((v, i) => (
                  <li key={v.key} style={{ "--i": i } as CSSProperties}>
                    <button type="button" className="aw-vol" data-vol={v.key} onClick={() => { lastOpen.current = v.key; setOpen(v.key); }}
                      style={{ "--vol": v.ink.color, "--thick": `${Math.min(16, 4 + v.entries.length)}px` } as CSSProperties}
                      aria-label={`Ouvrir le ${volLabel(v).toLowerCase()}, ${v.year ?? "distinctions non datées"}, ${v.entries.length} distinction${v.entries.length > 1 ? "s" : ""}`}>
                      <span className="aw-vol-book">
                        <span className="aw-vol-spine" aria-hidden="true"><span>{volLabel(v)}</span></span>
                        <span className="aw-vol-front"><Cover v={v} faces={faces} /></span>
                        <span className="aw-vol-pages" aria-hidden="true" />
                      </span>
                      <span className="aw-vol-label"><b>{volLabel(v)}</b> · {v.entries.length} distinction{v.entries.length > 1 ? "s" : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="aw-plank" aria-hidden="true" />
              <p className="aw-small aw-shelf-hint">Du plus ancien au plus récent. Le hors-série réunit les distinctions sans année.</p>
            </div>
          )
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

"use client";
// B · ARCADE BURST. Violet profond (jamais noir), magenta, lime, orange. Titres Unbounded,
// chiffres Chakra Petch, lecture Sora. Portraits en autocollants découpés à bord blanc,
// bandeaux de nom inclinés, trame d'impression. Menu : liste de modes d'arcade en barres.
import { useState, type CSSProperties } from "react";
import type { DirProps } from "./Nakama";
import type { ASMember } from "../all-stars/data";
import { Cut, FaceSwitch, Glyph, Pic, RUBRICS, ANNUAIRE, hasCut, nameScale, openHref, pad3, protoHref, rubricVars, statsOf, tierOfStat, useTwoTap, type Face , nm, hostLine } from "./parts";
import { SORTS, cardCases, daysLabel, exampleNominees, hallVolumes, mostAwarded, rosterView, type Sort } from "./logic";
import { FitBox } from "../all-stars/kit";

const MODES = ["fighters", "awards", "jeux", "teams", "wanted", "birthdays", "bibliotheque", "cinema", "liens", "atelier", "bons-plans", "calendrier"];
const g = (c: string) => ({ ["--g" as string]: c } as CSSProperties);

export default function B(p: DirProps) {
  const sel = p.data.cast.find((m) => m.id === p.selId)!;
  return (
    <div className="nb">
      <header className="nb-top">
        <a className="nb-logo" href={protoHref({ d: "b", s: "home", face: p.face })}><span>Guilde</span><span>Otaku</span></a>
        <nav aria-label="Rubriques">
          {([["roster", "Annuaire"], ["awards", "Awards"], ["hall", "Hall"]] as const).map(([s, l]) => <a key={s} href={protoHref({ d: "b", s, face: p.face })} aria-current={p.screen === s ? "page" : undefined}>{l}</a>)}
        </nav>
      </header>
      {p.screen === "home" && <Home {...p} />}
      {p.screen === "roster" && <Roster {...p} />}
      {p.screen === "perso" && <Perso {...p} m={sel} />}
      {p.screen === "carte" && <Cards {...p} sel={sel} />}
      {p.screen === "awards" && <Awards {...p} />}
      {p.screen === "hall" && <Hall {...p} />}
    </div>
  );
}

function Sticker({ m, face, className = "", eager }: { m: ASMember; face: Face; className?: string; eager?: boolean }) {
  return hasCut(m, face)
    ? <span className={`nb-stk is-cut ${className}`}><Cut m={m} face={face} eager={eager} /></span>
    : <span className={`nb-stk is-pic ${className}`}><Pic m={m} face={face} eager={eager} /></span>;
}

/* ───────── Accueil ───────── */
function Home({ data, face }: DirProps) {
  const star = data.cast.find((m) => m.id === data.star) ?? data.cast[0];
  const modes = [ANNUAIRE, ...MODES.map((id) => RUBRICS.find((r) => r.id === id)!)];
  const two = useTwoTap<string>("fighters");
  const hostOf = (id: string) => data.cast.find((m) => m.id === data.entries.find((e) => e.id === id)?.host);
  const fs = (f: Face) => protoHref({ d: "b", s: "home", face: f });
  const href = (id: string, h: string) => (id === "awards" ? protoHref({ d: "b", s: "awards", face }) : id === "membres" ? protoHref({ d: "b", s: "roster", face }) : h);
  return (
    <main className="nb-home">
      <section className="nb-stage" style={g(star.accent)}>
        <div className="nb-stage__burst" aria-hidden="true" />
        <Sticker m={star} face={face} className="nb-stage__fig" eager />
        <div className="nb-stage__txt">
          <p className="nb-tag">Membre de la semaine <b>S{data.week}</b></p>
          <h1 className="nb-banner" style={{ ["--fs" as string]: nameScale(star.name, 1, 0.5) }}><span>{nm(star.name)}</span></h1>
          <p className="nb-stage__meta"><Glyph rank={star.rank} />{star.rank} <b>N° {pad3(star.no)}</b></p>
          <div className="nb-row">
            <a className="nb-btn" href={protoHref({ d: "b", s: "perso", m: star.id, face })}>Fiche perso</a>
            <FaceSwitch face={face} href={fs} className="nb-face" />
          </div>
        </div>
      </section>
      <section className="nb-menu" aria-label="Modes">
        <h2 className="nb-h2">Mode select</h2>
        <ul>
          {modes.map((r) => {
            const h = hostOf(r.id === "membres" ? "annuaire" : r.id);
            const on = two.cur === r.id;
            const why = data.entries.find((e) => e.id === (r.id === "membres" ? "annuaire" : r.id))?.why;
            return (
              <li key={r.id} style={rubricVars(r)} className={on ? "is-on" : ""}>
                <a href={href(r.id, r.href)} {...two.bind(r.id)}>
                  <span className="nb-menu__l">{r.label}</span>
                  {h && <span className="nb-menu__h"><Pic m={h} face={face} /></span>}
                </a>
                {on && (
                  <div className="nb-menu__x">
                    <p>{r.blurb}{h && why ? ` ${hostLine(h.first, why)}.` : ""}</p>
                    <a className="nb-btn nb-btn--sm" href={href(r.id, r.href)}>Ouvrir</a>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="nb-feed">
        {data.song && <article className="nb-song"><p className="nb-tag">Générique du jour</p><h3>{data.song.title}</h3><p>{data.song.artist} · {data.song.anime}</p></article>}
        {data.birthdays.slice(0, 2).map((b) => <article key={b.id} className="nb-bd"><p className="nb-tag">Anniversaire</p><h3>{b.first}</h3><p>{daysLabel(b.days)}</p></article>)}
      </section>
    </main>
  );
}

/* ───────── Annuaire ───────── */
function Roster({ data, face, dir }: DirProps) {
  const [grade, setGrade] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("no");
  const [view, setView] = useState<"compact" | "collection">("compact");
  const list = rosterView(data.roster, grade, sort);
  const two = useTwoTap<number>(data.star);
  const cur = data.roster.find((m) => m.id === two.cur) ?? list[0];
  const inCast = (id: number) => data.cast.some((c) => c.id === id);
  return (
    <main className="nb-roster">
      {cur && (
        <section className="nb-sel" style={g(cur.accent)} aria-live="polite">
          <span className="nb-stk is-pic nb-sel__fig"><Pic m={cur} face={face} eager /></span>
          <div className="nb-sel__txt">
            <p className="nb-tag">N° {pad3(cur.id)} <b>{cur.rank}</b></p>
            <h1 className="nb-banner" style={{ ["--fs" as string]: nameScale(cur.name, 0.8, 0.42) }}><span>{nm(cur.name)}</span></h1>
            {cur.stats && <dl className="nb-nums">{statsOf(cur.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
            <a className="nb-btn" href={openHref(dir, cur.id, inCast(cur.id), face)}>Choisir</a>
          </div>
        </section>
      )}
      <div className="nb-tools">
        <FaceSwitch face={face} href={(f) => protoHref({ d: "b", s: "roster", face: f })} className="nb-face" />
        <div className="nb-seg" role="group" aria-label="Affichage">
          <button aria-pressed={view === "compact"} onClick={() => setView("compact")}>Roster</button>
          <button aria-pressed={view === "collection"} onClick={() => setView("collection")}>Collection</button>
        </div>
        <select aria-label="Trier" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map((s) => <option key={s.id} value={s.id}>Tri : {s.label}</option>)}</select>
      </div>
      <div className="nb-grades" role="group" aria-label="Grades">
        <button aria-pressed={!grade} onClick={() => setGrade(null)}>Tous {data.total}</button>
        {data.grades.map((x) => <button key={x.rank} aria-pressed={grade === x.rank} onClick={() => setGrade(x.rank)} style={g(x.accent)}><Glyph rank={x.rank} />{x.rank}</button>)}
      </div>
      <ul className={`nb-tray is-${view}`}>
        {list.map((m) => (
          <li key={m.id} style={g(m.accent)}>
            <a href={openHref(dir, m.id, inCast(m.id), face)} {...two.bind(m.id)} aria-label={`${m.name}, N° ${pad3(m.id)}`}>
              <Pic m={m} face={face} />
              <span className="nb-tray__n">{nm(m.name)}</span>
              {view === "collection" && <span className="nb-tray__m"><Glyph rank={m.rank} />{m.awards ? `${m.awards} ★` : m.rank}</span>}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}

/* ───────── Personnage ───────── */
function Perso({ data, face, m }: DirProps & { m: ASMember }) {
  const powers = [m.special && { k: "Coup spécial", n: m.special.name, t: m.special.effect, c: "#ff7a1a" }, m.bankai && { k: "Bankai", n: m.bankai.nom, s: m.bankai.sens, t: m.bankai.effet, c: "#ff2e88" }, m.domaine && { k: "Extension du territoire", n: m.domaine.nom, s: m.domaine.sens, t: m.domaine.effet, c: "#c6ff3d" }].filter(Boolean) as { k: string; n: string; s?: string; t: string; c: string }[];
  return (
    <main className="nb-perso" style={g(m.accent)}>
      <section className="nb-perso__hero">
        <div className="nb-stage__burst" aria-hidden="true" />
        <Sticker m={m} face={face} className="nb-perso__fig" eager />
        <div className="nb-perso__id">
          <p className="nb-tag">N° {pad3(m.no)} <b>{m.generation}</b></p>
          <h1 className="nb-banner" style={{ ["--fs" as string]: nameScale(m.name, 1, 0.45) }}><span>{nm(m.name)}</span></h1>
          {m.alias && <p className="nb-alias">« {m.alias} »</p>}
          <FaceSwitch face={face} href={(f) => protoHref({ d: "b", s: "perso", m: m.id, face: f })} className="nb-face" />
        </div>
      </section>
      <section className="nb-perso__body">
        {m.stats && <div className="nb-bigstats">{statsOf(m.stats).map(([k, v]) => <div key={k}><b>{v}</b><span>{k}</span><em>{tierOfStat(v)}</em></div>)}</div>}
        <div className="nb-badges">
          <span className="nb-badge" style={g(m.accent)}><small>Grade</small><Glyph rank={m.rank} />{m.rank}</span>
          {m.rankLogo && <span className="nb-badge"><small>Anime du grade</small><img src={m.rankLogo} alt="" /></span>}
          {m.series && <span className="nb-badge"><small>Œuvre</small>{m.series.logo ? <img src={m.series.logo} alt={m.series.title} /> : m.series.title}</span>}
        </div>
        {powers.map((x) => <article key={x.k} className="nb-move" style={{ ["--c" as string]: x.c } as CSSProperties}><p className="nb-tag">{x.k}</p><h3>{x.n}</h3>{x.s && <p className="nb-move__s">{x.s}</p>}<p>{x.t}</p></article>)}
        <dl className="nb-facts">
          {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
          {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
          {m.tracks[0] && <div><dt>Musique</dt><dd>{m.tracks[0].title}</dd></div>}
        </dl>
        {m.bio && <p className="nb-bio">{m.bio}</p>}
        {m.awardsFull.length > 0 && <ul className="nb-aw">{m.awardsFull.map((a, i) => <li key={i}>{a.title}{a.year ? ` · ${a.year}` : ""}</li>)}</ul>}
        {m.works.length > 0 && <ul className="nb-works">{m.works.slice(0, 6).map((w) => <li key={w.title}>{w.cover && <img src={w.cover} alt="" loading="lazy" />}<span>{w.title}</span></li>)}</ul>}
        <nav className="nb-others" aria-label="Autres membres">{data.cast.filter((c) => c.id !== m.id).slice(0, 8).map((c) => <a key={c.id} href={protoHref({ d: "b", s: "perso", m: c.id, face })} title={c.name} style={g(c.accent)}><Pic m={c} face={face} /></a>)}</nav>
      </section>
    </main>
  );
}

/* ───────── Carte ───────── */
function CardB({ m, face }: { m: ASMember; face: Face }) {
  return (
    <div className="nb-card" style={g(m.accent)}>
      <div className="nb-card__dots" aria-hidden="true" />
      <div className="nb-card__fig"><Pic m={m} face={face} eager /></div>
      <span className="nb-card__no">N°{pad3(m.no)}</span>
      <div className="nb-card__rank"><Glyph rank={m.rank} /><span>{m.rank}</span></div>
      <h2 className="nb-card__name" style={{ ["--fs" as string]: nameScale(m.name, 1, 0.45) }}><span>{nm(m.name)}</span></h2>
      {m.stats && <dl className="nb-card__stats">{statsOf(m.stats).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
      <div className="nb-card__foot">{m.series?.logo ? <img src={m.series.logo} alt={m.series.title} className={m.seriesTone === "light" ? "on-ink" : ""} /> : <span>{m.series?.title}</span>}{m.awards.length > 0 && <b>{m.awards.length} ★</b>}</div>
    </div>
  );
}
function Cards({ data, sel }: DirProps & { sel: ASMember }) {
  return (
    <main className="nb-cards">
      <h1 className="nb-h1">Cartes à collectionner</h1>
      <ul>{cardCases(data, sel).map((c) => <li key={c.m.id + c.face}><FitBox w={1080} h={1350} max={380}><CardB m={c.m} face={c.face} /></FitBox><p>{c.why}</p></li>)}</ul>
    </main>
  );
}

/* ───────── Awards ───────── */
function People({ ids, data, face }: { ids: number[]; data: DirProps["data"]; face: Face }) {
  return <div className="nb-ppl">{ids.map((id) => { const n = data.names[id]; return n ? <span key={id} style={g(n.accent)}><Pic m={n} face={face} /><b>{nm(n.name)}</b></span> : null; })}</div>;
}
function Awards({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const last = vols.find((v) => v.year) ?? vols[0];
  return (
    <main className="nb-aw">
      <section className="nb-poster">
        <div className="nb-poster__splat" aria-hidden="true" />
        <p className="nb-tag">Cérémonie de la Guilde</p>
        <h1><span>Guilde Otaku</span><span>Awards</span></h1>
        <p className="nb-poster__state">Aucune édition ouverte. Les catégories arrivent avec la prochaine édition.</p>
        <ol><li>Nominations</li><li>Vote par code</li><li>Cérémonie</li><li>Hall of Fame</li></ol>
      </section>
      <section>
        <h2 className="nb-h2">Nominés <small>exemple de mise en page, sans catégorie officielle</small></h2>
        <ul className="nb-noms">{exampleNominees(data).map((m, i) => <li key={m.id} style={{ ...g(m.accent), ["--r" as string]: `${[-4, 3, -2, 5][i]}deg` } as CSSProperties}><Sticker m={m} face={face} /><b>{nm(m.name)}</b></li>)}</ul>
      </section>
      {last && <section><h2 className="nb-h2">Derniers lauréats <small>{last.year ?? "non datés"}, distinctions réelles</small></h2><ul className="nb-wins">{last.entries.map((e) => <li key={e.key}><h3>{e.title}</h3><People ids={e.memberIds} data={data} face={face} /></li>)}</ul></section>}
    </main>
  );
}

/* ───────── Hall of Fame ───────── */
function Hall({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const [open, setOpen] = useState(0);
  const v = vols[open];
  return (
    <main className="nb-hall">
      <h1 className="nb-h1">Hall of Fame</h1>
      <div className="nb-rack" role="tablist" aria-label="Volumes par année">
        {vols.map((x, i) => <button key={String(x.year)} role="tab" aria-selected={i === open} onClick={() => setOpen(i)}><b>{x.year ?? "?"}</b><span>{x.entries.length} titre{x.entries.length > 1 ? "s" : ""}</span></button>)}
      </div>
      {v && <ul className="nb-wins">{v.entries.map((e) => <li key={e.key}><h3>{e.title}</h3>{e.description && <p>{e.description}</p>}<People ids={e.memberIds} data={data} face={face} /></li>)}</ul>}
      <h2 className="nb-h2">Les plus titrés</h2>
      <ul className="nb-noms">{mostAwarded(data.hall).map(({ id, count }, i) => { const n = data.names[id]; return n ? <li key={id} style={{ ...g(n.accent), ["--r" as string]: `${[-3, 2, -1, 4, -4, 1][i]}deg` } as CSSProperties}><span className="nb-stk is-pic"><Pic m={n} face={face} /></span><b>{nm(n.name)} · {count}</b></li> : null; })}</ul>
    </main>
  );
}

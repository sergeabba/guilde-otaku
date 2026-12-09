"use client";
// C · ANIME FESTIVAL. Crème, corail, bleu ciel, tournesol, menthe. Titres Syne, lecture
// Familjen Grotesk. Programme de festival : portraits en impression riso (aplat décalé),
// rubriques en billets, mise en page éditoriale asymétrique.
import { useState, type CSSProperties } from "react";
import type { DirProps } from "./Nakama";
import type { ASMember } from "../all-stars/data";
import { FaceSwitch, Glyph, Pic, RUBRICS, ANNUAIRE, nameScale, openHref, pad3, protoHref, rubricVars, statsOf, useTwoTap, type Face, type PicSrc , nm, hostLine } from "./parts";
import { SORTS, cardCases, daysLabel, exampleNominees, hallVolumes, mostAwarded, rosterView, type Sort } from "./logic";
import { FitBox } from "../all-stars/kit";

const MODES = ["awards", "birthdays", "cinema", "bibliotheque", "teams", "jeux", "fighters", "wanted", "liens", "calendrier", "bons-plans", "atelier"];
const INKS = ["#ff6b5b", "#49b6ff", "#ffc93c", "#3dd6a3"];
const g = (c: string) => ({ ["--g" as string]: c } as CSSProperties);

/** Portrait riso : aplat de couleur décalé derrière, image légèrement désaturée. */
function Riso({ m, face, ink, className = "", eager }: { m: PicSrc; face: Face; ink: string; className?: string; eager?: boolean }) {
  return <span className={`nf-riso ${className}`} style={{ ["--rz" as string]: ink } as CSSProperties}><Pic m={m} face={face} eager={eager} /></span>;
}

export default function C(p: DirProps) {
  const sel = p.data.cast.find((m) => m.id === p.selId)!;
  return (
    <div className="nf">
      <header className="nf-mast">
        <a href={protoHref({ d: "c", s: "home", face: p.face })} className="nf-mast__t">Guilde Otaku</a>
        <p className="nf-mast__d">Le programme · semaine {p.data.week} · {p.data.dateLabel}</p>
        <nav aria-label="Rubriques">
          {([["roster", "Annuaire"], ["awards", "Awards"], ["hall", "Hall of Fame"]] as const).map(([s, l]) => <a key={s} href={protoHref({ d: "c", s, face: p.face })} aria-current={p.screen === s ? "page" : undefined}>{l}</a>)}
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

/* ───────── Accueil ───────── */
function Home({ data, face }: DirProps) {
  const star = data.cast.find((m) => m.id === data.star) ?? data.cast[0];
  const modes = [ANNUAIRE, ...MODES.map((id) => RUBRICS.find((r) => r.id === id)!)];
  const two = useTwoTap<string>("awards");
  const cur = modes.find((r) => r.id === two.cur) ?? modes[0];
  const key = (id: string) => (id === "membres" ? "annuaire" : id);
  const hostOf = (id: string) => data.cast.find((m) => m.id === data.entries.find((e) => e.id === key(id))?.host);
  const href = (r: { id: string; href: string }) => (r.id === "awards" ? protoHref({ d: "c", s: "awards", face }) : r.id === "membres" ? protoHref({ d: "c", s: "roster", face }) : r.href);
  const host = hostOf(cur.id);
  const why = data.entries.find((e) => e.id === key(cur.id))?.why;
  return (
    <main className="nf-home">
      <section className="nf-lead">
        <Riso m={star} face={face} ink="#ff6b5b" className="nf-lead__pic" eager />
        <div className="nf-lead__txt">
          <p className="nf-over">À l&apos;affiche cette semaine</p>
          <h1 style={{ ["--fs" as string]: nameScale(star.name, 1, 0.5) }}>{nm(star.name)}</h1>
          <p className="nf-lead__meta"><span style={g(star.accent)}><Glyph rank={star.rank} /> {star.rank}</span> · N° {pad3(star.no)}{star.series ? ` · ${star.series.title}` : ""}</p>
          <p className="nf-lead__lede">{star.lede}</p>
          <div className="nf-row"><a className="nf-btn" href={protoHref({ d: "c", s: "perso", m: star.id, face })}>Lire le portrait</a><FaceSwitch face={face} href={(f) => protoHref({ d: "c", s: "home", face: f })} className="nf-face" /></div>
        </div>
      </section>

      <section className="nf-prog" aria-labelledby="nf-prog-t">
        <h2 id="nf-prog-t" className="nf-h2">Au programme</h2>
        <ol className="nf-tickets">
          {modes.map((r, i) => (
            <li key={r.id} style={rubricVars(r)}>
              <a href={href(r)} {...two.bind(r.id)}>
                <span className="nf-ticket__no">{String(i + 1).padStart(2, "0")}</span>
                <span className="nf-ticket__l">{r.label}</span>
              </a>
            </li>
          ))}
        </ol>
        <article className="nf-now" style={rubricVars(cur)} aria-live="polite">
          {host && <Riso m={host} face={face} ink={cur.c1} className="nf-now__pic" />}
          <div>
            <p className="nf-over">{cur.label}</p>
            <p className="nf-now__b">{cur.blurb}</p>
            {host && why && <p className="nf-now__h">{hostLine(host.first, why)}</p>}
            <a className="nf-btn" href={href(cur)}>Entrer</a>
          </div>
        </article>
      </section>

      <aside className="nf-col">
        {data.song && <article><p className="nf-over">Générique du jour</p><h3>{data.song.title}</h3><p>{data.song.artist}, pour {data.song.anime} ({data.song.year})</p></article>}
        <article><p className="nf-over">Calendrier</p><ul>{data.birthdays.slice(0, 3).map((b) => <li key={b.id}><b>{b.first}</b> souffle ses bougies {daysLabel(b.days)}</li>)}</ul></article>
        <article><p className="nf-over">Awards</p><p>Aucune édition ouverte pour l&apos;instant.</p></article>
      </aside>
    </main>
  );
}

/* ───────── Annuaire ───────── */
function Roster({ data, face, dir }: DirProps) {
  const [grade, setGrade] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("nom");
  const [view, setView] = useState<"compact" | "collection">("collection");
  const list = rosterView(data.roster, grade, sort);
  const two = useTwoTap<number>(data.star);
  const cur = data.roster.find((m) => m.id === two.cur) ?? list[0];
  const inCast = (id: number) => data.cast.some((c) => c.id === id);
  return (
    <main className="nf-roster">
      <div className="nf-roster__head">
        <h1 className="nf-h1">La troupe <em>{data.total} membres</em></h1>
        <div className="nf-filters" role="group" aria-label="Grades">
          <button aria-pressed={!grade} onClick={() => setGrade(null)}>Tous</button>
          {data.grades.map((x) => <button key={x.rank} aria-pressed={grade === x.rank} onClick={() => setGrade(x.rank)} style={g(x.accent)}>{x.rank} <sup>{x.count}</sup></button>)}
        </div>
        <div className="nf-tools">
          <span>Trier par</span>{SORTS.map((s) => <button key={s.id} aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.label}</button>)}
          <span className="nf-tools__sep" />
          <button aria-pressed={view === "collection"} onClick={() => setView("collection")}>Catalogue</button>
          <button aria-pressed={view === "compact"} onClick={() => setView("compact")}>Liste serrée</button>
          <FaceSwitch face={face} href={(f) => protoHref({ d: "c", s: "roster", face: f })} className="nf-face" />
        </div>
      </div>
      <div className="nf-roster__body">
        <ul className={`nf-cat is-${view}`}>
          {list.map((m, i) => (
            <li key={m.id} style={g(m.accent)}>
              <a href={openHref(dir, m.id, inCast(m.id), face)} {...two.bind(m.id)}>
                {view === "collection" ? <Riso m={m} face={face} ink={INKS[i % 4]} /> : <Pic m={m} face={face} />}
                <span className="nf-cat__n">{nm(m.name)}</span>
                <span className="nf-cat__r">N° {pad3(m.id)} · {m.rank}</span>
              </a>
            </li>
          ))}
        </ul>
        {cur && (
          <aside className="nf-peek" style={g(cur.accent)} aria-live="polite">
            <Riso m={cur} face={face} ink="#49b6ff" className="nf-peek__pic" eager />
            <div>
              <p className="nf-over">N° {pad3(cur.id)} · {cur.rank}</p>
              <h2 style={{ ["--fs" as string]: nameScale(cur.name, 1, 0.6) }}>{nm(cur.name)}</h2>
              {cur.stats && <p className="nf-peek__s">{statsOf(cur.stats).map(([k, v]) => <span key={k}>{k} <b>{v}</b></span>)}</p>}
              {cur.series && <p className="nf-peek__w">Œuvre favorite : {cur.series.title}</p>}
              <a className="nf-btn" href={openHref(dir, cur.id, inCast(cur.id), face)}>Voir le portrait</a>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}

/* ───────── Personnage ───────── */
function Perso({ data, face, m }: DirProps & { m: ASMember }) {
  const powers = [m.special && { k: "Coup spécial", n: m.special.name, t: m.special.effect }, m.bankai && { k: "Bankai", n: m.bankai.nom, s: m.bankai.sens, t: m.bankai.effet }, m.domaine && { k: "Extension du territoire", n: m.domaine.nom, s: m.domaine.sens, t: m.domaine.effet }].filter(Boolean) as { k: string; n: string; s?: string; t: string }[];
  return (
    <main className="nf-perso" style={g(m.accent)}>
      <header className="nf-perso__head">
        <p className="nf-over">Portrait · N° {pad3(m.no)} · {m.generation}</p>
        <h1 style={{ ["--fs" as string]: nameScale(m.name, 1, 0.45) }}>{nm(m.name)}</h1>
        {m.alias && <p className="nf-perso__alias">dit {m.alias}</p>}
        <FaceSwitch face={face} href={(f) => protoHref({ d: "c", s: "perso", m: m.id, face: f })} className="nf-face" />
      </header>
      <div className="nf-perso__grid">
        <Riso m={m} face={face} ink="#ffc93c" className="nf-perso__pic" eager />
        <div className="nf-perso__col">
          {m.bio && <p className="nf-drop">{m.bio}</p>}
          {m.stats && <dl className="nf-keys">{statsOf(m.stats).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
          <dl className="nf-facts">
            <div><dt>Grade</dt><dd><Glyph rank={m.rank} /> {m.rank}</dd></div>
            {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
            {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
            {m.tracks[0] && <div><dt>Musique</dt><dd>{m.tracks[0].title}{m.tracks[0].artist ? `, ${m.tracks[0].artist}` : ""}</dd></div>}
          </dl>
          <div className="nf-logos">
            {m.series?.logo && <figure><img src={m.series.logo} alt={m.series.title} /><figcaption>Œuvre favorite</figcaption></figure>}
            {m.rankLogo && <figure><img src={m.rankLogo} alt="" /><figcaption>Anime associé au grade</figcaption></figure>}
          </div>
        </div>
      </div>
      {powers.length > 0 && <section className="nf-quotes">{powers.map((x, i) => <blockquote key={x.k} style={{ ["--rz" as string]: INKS[i] } as CSSProperties}><p className="nf-over">{x.k}</p><h3>{x.n}</h3>{x.s && <p className="nf-quotes__s">{x.s}</p>}<p>{x.t}</p></blockquote>)}</section>}
      {m.awardsFull.length > 0 && <section><h2 className="nf-h2">Distinctions</h2><ul className="nf-list">{m.awardsFull.map((a, i) => <li key={i}><b>{a.title}</b>{a.year ? <span>{a.year}</span> : null}</li>)}</ul></section>}
      {m.works.length > 0 && <section><h2 className="nf-h2">Ses univers</h2><ul className="nf-shelf">{m.works.slice(0, 8).map((w) => <li key={w.title}>{w.cover && <img src={w.cover} alt="" loading="lazy" />}<span>{w.title}</span></li>)}</ul></section>}
      <nav className="nf-next" aria-label="Autres portraits">{data.cast.filter((c) => c.id !== m.id).slice(0, 6).map((c) => <a key={c.id} href={protoHref({ d: "c", s: "perso", m: c.id, face })}>{nm(c.name)}</a>)}</nav>
    </main>
  );
}

/* ───────── Carte ───────── */
function CardC({ m, face, ink }: { m: ASMember; face: Face; ink: string }) {
  return (
    <div className="nf-card" style={{ ...g(m.accent), ["--rz" as string]: ink } as CSSProperties}>
      <div className="nf-card__top"><span>Guilde Otaku</span><span>N° {pad3(m.no)}</span></div>
      <Riso m={m} face={face} ink={ink} className="nf-card__pic" eager />
      <h2 style={{ ["--fs" as string]: nameScale(m.name, m.name.length > 16 ? 0.62 : 1, 0.4) }}>{nm(m.name)}</h2>
      <div className="nf-card__perf" aria-hidden="true" />
      <div className="nf-card__foot">
        <span className="nf-card__rank"><Glyph rank={m.rank} />{m.rank}</span>
        {m.stats && <span className="nf-card__st">{statsOf(m.stats).map(([k, v]) => <i key={k}>{k[0]} {v}</i>)}</span>}
        {m.series?.logo ? <img src={m.series.logo} alt={m.series.title} className={m.seriesTone === "light" ? "on-ink" : ""} /> : <span>{m.series?.title}</span>}
        {m.awards.length > 0 && <b>{m.awards.length} distinction{m.awards.length > 1 ? "s" : ""}</b>}
      </div>
    </div>
  );
}
function Cards({ data, sel }: DirProps & { sel: ASMember }) {
  return (
    <main className="nf-cards">
      <h1 className="nf-h1">Pass collection</h1>
      <ul>{cardCases(data, sel).map((c, i) => <li key={c.m.id + c.face}><FitBox w={1080} h={1350} max={380}><CardC m={c.m} face={c.face} ink={INKS[i % 4]} /></FitBox><p>{c.why}</p></li>)}</ul>
    </main>
  );
}

/* ───────── Awards ───────── */
function Names({ ids, data, face }: { ids: number[]; data: DirProps["data"]; face: Face }) {
  return <span className="nf-names">{ids.map((id) => { const n = data.names[id]; return n ? <span key={id}><Pic m={n} face={face} />{nm(n.name)}</span> : null; })}</span>;
}
function Awards({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const last = vols.find((v) => v.year) ?? vols[0];
  return (
    <main className="nf-aw">
      <section className="nf-affiche">
        <p className="nf-over">Festival de la Guilde</p>
        <h1><span>Les</span> <span>Awards</span> <span>de la Guilde</span></h1>
        <p>Aucune édition ouverte. Le programme et les catégories seront annoncés par l&apos;administration.</p>
        <ol><li><b>Acte I</b> Nominations</li><li><b>Acte II</b> Vote par code personnel</li><li><b>Acte III</b> Cérémonie</li><li><b>Épilogue</b> Hall of Fame</li></ol>
      </section>
      <section>
        <h2 className="nf-h2">En compétition <small>exemple de mise en page, aucune catégorie officielle</small></h2>
        <ul className="nf-noms">{exampleNominees(data).map((m, i) => <li key={m.id}><Riso m={m} face={face} ink={INKS[i]} /><b>{nm(m.name)}</b></li>)}</ul>
      </section>
      {last && <section><h2 className="nf-h2">Palmarès {last.year ?? ""} <small>distinctions réelles des fiches</small></h2><ul className="nf-list">{last.entries.map((e) => <li key={e.key}><b>{e.title}</b><Names ids={e.memberIds} data={data} face={face} /></li>)}</ul></section>}
    </main>
  );
}

/* ───────── Hall of Fame ───────── */
function Hall({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const [open, setOpen] = useState(0);
  const v = vols[open];
  return (
    <main className="nf-hall">
      <h1 className="nf-h1">La bibliothèque des lauréats <em>{data.hall.length} distinctions</em></h1>
      <div className="nf-books" role="tablist" aria-label="Volumes">
        {vols.map((x, i) => <button key={String(x.year)} role="tab" aria-selected={i === open} onClick={() => setOpen(i)} style={{ ["--rz" as string]: INKS[i % 4] } as CSSProperties}><span className="nf-books__y">{x.year ?? "Sans date"}</span><span className="nf-books__t">Volume {vols.length - i}</span></button>)}
      </div>
      {v && <section className="nf-page"><p className="nf-over">Volume {vols.length - open}</p><h2>{v.year ?? "Sans date"}</h2><ul className="nf-list">{v.entries.map((e) => <li key={e.key}><b>{e.title}</b>{e.description && <em>{e.description}</em>}<Names ids={e.memberIds} data={data} face={face} /></li>)}</ul></section>}
      <section><h2 className="nf-h2">Les plus distingués</h2><ol className="nf-rank">{mostAwarded(data.hall).map(({ id, count }, i) => { const n = data.names[id]; return n ? <li key={id}><Riso m={n} face={face} ink={INKS[i % 4]} /><b>{nm(n.name)}</b><span>{count} distinction{count > 1 ? "s" : ""}</span></li> : null; })}</ol></section>
    </main>
  );
}

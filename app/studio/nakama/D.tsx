"use client";
// D · BATTLE NETWORK. Gris clair, panneaux marine, turquoise, volt, orange. Titres Anybody
// (largeur variable), chiffres Tomorrow, lecture Plus Jakarta Sans. Repères d'interface de
// match, radar des trois statistiques réelles, navigation en réseau avec de vrais compteurs.
import { useState, type CSSProperties } from "react";
import type { DirProps } from "./Nakama";
import type { ASMember } from "../all-stars/data";
import { Cut, FaceSwitch, Glyph, Pic, RUBRICS, ANNUAIRE, hasCut, nameScale, openHref, pad3, protoHref, rubricVars, statsOf, tierOfStat, useTwoTap, type Face , nm, hostLine } from "./parts";
import { SORTS, cardCases, daysLabel, exampleNominees, hallVolumes, mostAwarded, rosterView, type Sort } from "./logic";
import { FitBox } from "../all-stars/kit";

const g = (c: string) => ({ ["--g" as string]: c } as CSSProperties);
const MODES = ["fighters", "teams", "awards", "jeux", "wanted", "birthdays", "bibliotheque", "cinema", "calendrier", "liens", "bons-plans", "atelier"];

/** Radar des trois statistiques réelles (sur 100). */
function Radar({ s, size = 160 }: { s: NonNullable<ASMember["stats"]>; size?: number }) {
  const c = size / 2, r = size / 2 - 22;
  const pt = (v: number, i: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; return [c + Math.cos(a) * r * (v / 100), c + Math.sin(a) * r * (v / 100)]; };
  const vals = [s.force, s.vitesse, s.technique];
  const poly = (k: number[]) => k.map((v, i) => pt(v, i).join(",")).join(" ");
  return (
    <svg className="nd-radar" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Force ${s.force}, vitesse ${s.vitesse}, technique ${s.technique}`}>
      {[100, 66, 33].map((k) => <polygon key={k} points={poly([k, k, k])} className="nd-radar__grid" />)}
      <polygon points={poly(vals)} className="nd-radar__val" />
      {["FOR", "VIT", "TEC"].map((l, i) => { const [x, y] = pt(122, i); return <text key={l} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{l}</text>; })}
    </svg>
  );
}

export default function D(p: DirProps) {
  const sel = p.data.cast.find((m) => m.id === p.selId)!;
  return (
    <div className="nd">
      <header className="nd-top">
        <a className="nd-logo" href={protoHref({ d: "d", s: "home", face: p.face })}><b>GO</b> Guilde Otaku</a>
        <nav aria-label="Rubriques">
          {([["roster", "Annuaire"], ["awards", "Awards"], ["hall", "Archives"]] as const).map(([s, l]) => <a key={s} href={protoHref({ d: "d", s, face: p.face })} aria-current={p.screen === s ? "page" : undefined}>{l}</a>)}
        </nav>
        <span className="nd-top__live">S{p.data.week} · {p.data.total} membres</span>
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
  const two = useTwoTap<string>("membres");
  const cur = modes.find((r) => r.id === two.cur) ?? modes[0];
  const key = (id: string) => (id === "membres" ? "annuaire" : id);
  const host = data.cast.find((m) => m.id === data.entries.find((e) => e.id === key(cur.id))?.host);
  const why = data.entries.find((e) => e.id === key(cur.id))?.why;
  const href = (r: { id: string; href: string }) => (r.id === "awards" ? protoHref({ d: "d", s: "awards", face }) : r.id === "membres" ? protoHref({ d: "d", s: "roster", face }) : r.href);
  // Compteurs réels uniquement : membres, distinctions, prochain anniversaire.
  const counter: Record<string, string> = { membres: `${data.total}`, awards: `${data.hall.length}`, birthdays: data.birthdays[0] ? `J-${data.birthdays[0].days}` : "" };
  return (
    <main className="nd-home">
      <section className="nd-feat nd-hud" style={g(star.accent)}>
        <p className="nd-label">Membre de la semaine <span>S{data.week}</span></p>
        <div className={`nd-feat__fig${hasCut(star, face) ? " is-cut" : ""}`}><Cut m={star} face={face} eager /></div>
        <div className="nd-feat__panel">
          <h1 style={{ ["--fs" as string]: nameScale(star.name, 1, 0.5) }}>{nm(star.name)}</h1>
          <p className="nd-feat__meta"><span className="nd-chip" style={g(star.accent)}><Glyph rank={star.rank} />{star.rank}</span><span>ID {pad3(star.no)}</span></p>
          {star.stats && <div className="nd-feat__stats"><Radar s={star.stats} /><dl>{statsOf(star.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}<small>{tierOfStat(v)}</small></dd></div>)}</dl></div>}
          <div className="nd-row"><a className="nd-btn" href={protoHref({ d: "d", s: "perso", m: star.id, face })}>Ouvrir le profil</a><FaceSwitch face={face} href={(f) => protoHref({ d: "d", s: "home", face: f })} className="nd-face" /></div>
        </div>
      </section>
      <section className="nd-net" aria-labelledby="nd-net-t">
        <h2 id="nd-net-t" className="nd-label">Réseau de la Guilde</h2>
        <ul className="nd-nodes">
          {modes.map((r) => (
            <li key={r.id} style={rubricVars(r)}>
              <a href={href(r)} {...two.bind(r.id)}>
                <span className="nd-node__dot" aria-hidden="true" />
                <span className="nd-node__l">{r.label}</span>
                {counter[r.id] && <span className="nd-node__c">{counter[r.id]}</span>}
              </a>
            </li>
          ))}
        </ul>
        <div className="nd-term" style={rubricVars(cur)} aria-live="polite">
          <p className="nd-term__h">{cur.label}</p>
          <p>{cur.blurb}</p>
          {host && why && <p className="nd-term__x"><Pic m={host} face={face} />{hostLine(host.first, why)}</p>}
          <a className="nd-btn nd-btn--sm" href={href(cur)}>Connexion</a>
        </div>
      </section>
      <section className="nd-feed">
        {data.song && <article><p className="nd-label">Générique du jour</p><h3>{data.song.title}</h3><p>{data.song.artist} · {data.song.anime}</p></article>}
        <article><p className="nd-label">Prochains anniversaires</p><ul>{data.birthdays.slice(0, 3).map((b) => <li key={b.id}><b>J-{b.days}</b>{b.first}<span>{daysLabel(b.days)}</span></li>)}</ul></article>
        <article><p className="nd-label">Awards</p><p>Aucune édition ouverte.</p></article>
      </section>
    </main>
  );
}

/* ───────── Annuaire ───────── */
function Roster({ data, face, dir }: DirProps) {
  const [grade, setGrade] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("force");
  const [view, setView] = useState<"compact" | "collection">("compact");
  const list = rosterView(data.roster, grade, sort);
  const two = useTwoTap<number>(data.star);
  const cur = data.roster.find((m) => m.id === two.cur) ?? list[0];
  const inCast = (id: number) => data.cast.some((c) => c.id === id);
  return (
    <main className="nd-roster">
      <aside className="nd-filt">
        <p className="nd-label">Grades</p>
        <div role="group" aria-label="Grades">
          <button aria-pressed={!grade} onClick={() => setGrade(null)}>Tous<b>{data.total}</b></button>
          {data.grades.map((x) => <button key={x.rank} aria-pressed={grade === x.rank} onClick={() => setGrade(x.rank)} style={g(x.accent)}><Glyph rank={x.rank} />{x.rank}<b>{x.count}</b></button>)}
        </div>
      </aside>
      <section className="nd-list">
        <div className="nd-list__bar">
          <div className="nd-seg" role="group" aria-label="Affichage"><button aria-pressed={view === "compact"} onClick={() => setView("compact")}>Tableau</button><button aria-pressed={view === "collection"} onClick={() => setView("collection")}>Collection</button></div>
          <div className="nd-seg" role="group" aria-label="Tri">{SORTS.map((s) => <button key={s.id} aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.label}</button>)}</div>
          <FaceSwitch face={face} href={(f) => protoHref({ d: "d", s: "roster", face: f })} className="nd-face" />
        </div>
        <ul className={`nd-rows is-${view}`}>
          {list.map((m) => (
            <li key={m.id} style={g(m.accent)}>
              <a href={openHref(dir, m.id, inCast(m.id), face)} {...two.bind(m.id)}>
                <Pic m={m} face={face} />
                <span className="nd-rows__id">{pad3(m.id)}</span>
                <span className="nd-rows__n">{nm(m.name)}</span>
                <span className="nd-rows__r"><Glyph rank={m.rank} />{m.rank}</span>
                <span className="nd-rows__s">{m.stats ? `${m.stats.force} / ${m.stats.vitesse} / ${m.stats.technique}` : "–"}</span>
                <span className="nd-rows__a">{m.awards || ""}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      {cur && (
        <aside className="nd-scan nd-hud" style={g(cur.accent)} aria-live="polite">
          <Pic m={cur} face={face} className="nd-scan__pic" eager />
          <div className="nd-scan__txt">
            <p className="nd-label">ID {pad3(cur.id)} <span>{cur.rank}</span></p>
            <h2 style={{ ["--fs" as string]: nameScale(cur.name, 1, 0.6) }}>{nm(cur.name)}</h2>
            {cur.stats && <Radar s={cur.stats} size={130} />}
            <a className="nd-btn nd-btn--sm" href={openHref(dir, cur.id, inCast(cur.id), face)}>Ouvrir</a>
          </div>
        </aside>
      )}
    </main>
  );
}

/* ───────── Personnage ───────── */
function Perso({ data, face, m }: DirProps & { m: ASMember }) {
  const powers = [m.special && { k: "Coup spécial", n: m.special.name, t: m.special.effect }, m.bankai && { k: "Bankai", n: m.bankai.nom, s: m.bankai.sens, t: m.bankai.effet }, m.domaine && { k: "Extension du territoire", n: m.domaine.nom, s: m.domaine.sens, t: m.domaine.effet }].filter(Boolean) as { k: string; n: string; s?: string; t: string }[];
  return (
    <main className="nd-perso" style={g(m.accent)}>
      <section className="nd-perso__stage nd-hud">
        <p className="nd-label">Profil · ID {pad3(m.no)} <span>{m.generation}</span></p>
        <div className={`nd-perso__fig${hasCut(m, face) ? " is-cut" : ""}`}><Cut m={m} face={face} eager /></div>
        <h1 style={{ ["--fs" as string]: nameScale(m.name, 1, 0.45) }}>{nm(m.name)}</h1>
        {m.alias && <p className="nd-perso__alias">Alias : {m.alias}</p>}
        <FaceSwitch face={face} href={(f) => protoHref({ d: "d", s: "perso", m: m.id, face: f })} className="nd-face" />
      </section>
      <section className="nd-perso__data">
        <div className="nd-panel nd-ids">
          <div><p className="nd-label">Grade</p><span className="nd-chip" style={g(m.accent)}><Glyph rank={m.rank} />{m.rank}</span></div>
          {m.rankLogo && <div><p className="nd-label">Anime du grade</p><img src={m.rankLogo} alt="" /></div>}
          {m.series && <div><p className="nd-label">Œuvre favorite</p>{m.series.logo ? <img src={m.series.logo} alt={m.series.title} /> : <b>{m.series.title}</b>}</div>}
        </div>
        {m.stats && (
          <div className="nd-panel nd-statsbox">
            <Radar s={m.stats} size={180} />
            <dl>{statsOf(m.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><b>{v}</b><i style={{ ["--v" as string]: `${v}%` } as CSSProperties} /><small>{tierOfStat(v)}</small></dd></div>)}</dl>
          </div>
        )}
        {powers.map((x) => <article key={x.k} className="nd-panel nd-skill"><p className="nd-label">{x.k}</p><h3>{x.n}</h3>{x.s && <p className="nd-skill__s">{x.s}</p>}<p>{x.t}</p></article>)}
        <dl className="nd-panel nd-kv">
          {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
          {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
          <div><dt>Distinctions</dt><dd>{m.awards.length}</dd></div>
          <div><dt>Univers favoris</dt><dd>{m.works.length}</dd></div>
          {m.tracks[0] && <div><dt>Musique</dt><dd>{m.tracks[0].title}</dd></div>}
        </dl>
        {m.bio && <p className="nd-panel nd-bio">{m.bio}</p>}
        {m.awardsFull.length > 0 && <ul className="nd-panel nd-log">{m.awardsFull.map((a, i) => <li key={i}><span>{a.year ?? "----"}</span>{a.title}</li>)}</ul>}
        {m.works.length > 0 && <ul className="nd-covers">{m.works.slice(0, 8).map((w) => <li key={w.title}>{w.cover && <img src={w.cover} alt="" loading="lazy" />}<span>{w.title}</span></li>)}</ul>}
        <nav className="nd-others" aria-label="Autres profils">{data.cast.filter((c) => c.id !== m.id).slice(0, 8).map((c) => <a key={c.id} href={protoHref({ d: "d", s: "perso", m: c.id, face })} title={c.name} style={g(c.accent)}><Pic m={c} face={face} /></a>)}</nav>
      </section>
    </main>
  );
}

/* ───────── Carte ───────── */
function CardD({ m, face }: { m: ASMember; face: Face }) {
  return (
    <div className="nd-card" style={g(m.accent)}>
      <div className="nd-card__head"><span>ID {pad3(m.no)}</span><span className="nd-card__rank"><Glyph rank={m.rank} />{m.rank}</span></div>
      <div className="nd-card__fig"><Pic m={m} face={face} eager /></div>
      <h2 style={{ ["--fs" as string]: nameScale(m.name, 1, 0.45) }}>{nm(m.name)}</h2>
      <div className="nd-card__data">
        {m.stats ? <Radar s={m.stats} size={300} /> : <span />}
        {m.stats && <dl>{statsOf(m.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      </div>
      <div className="nd-card__foot">{m.series?.logo ? <img src={m.series.logo} alt={m.series.title} className={m.seriesTone === "light" ? "on-ink" : ""} /> : <span>{m.series?.title}</span>}{m.awards.length > 0 && <b>{m.awards.length} distinction{m.awards.length > 1 ? "s" : ""}</b>}</div>
    </div>
  );
}
function Cards({ data, sel }: DirProps & { sel: ASMember }) {
  return (
    <main className="nd-cards">
      <h1 className="nd-h1">Licences de combattant</h1>
      <ul>{cardCases(data, sel).map((c) => <li key={c.m.id + c.face}><FitBox w={1080} h={1350} max={380}><CardD m={c.m} face={c.face} /></FitBox><p>{c.why}</p></li>)}</ul>
    </main>
  );
}

/* ───────── Awards ───────── */
function Who({ ids, data, face }: { ids: number[]; data: DirProps["data"]; face: Face }) {
  return <span className="nd-who">{ids.map((id) => { const n = data.names[id]; return n ? <span key={id} style={g(n.accent)}><Pic m={n} face={face} />{nm(n.name)}</span> : null; })}</span>;
}
function Awards({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const last = vols.find((v) => v.year) ?? vols[0];
  return (
    <main className="nd-aw">
      <section className="nd-board nd-hud">
        <p className="nd-label">Événement <span>Statut : en attente</span></p>
        <h1>Guilde Otaku Awards</h1>
        <ol className="nd-phase">{["Nominations", "Vote par code", "Dépouillement", "Cérémonie"].map((x, i) => <li key={x}><b>0{i + 1}</b>{x}</li>)}</ol>
        <p>Aucune édition ouverte. Les catégories seront ajoutées par l&apos;administration ; le module accepte n&apos;importe quel nombre de catégories.</p>
      </section>
      <section>
        <h2 className="nd-h2">Grille des nominés <small>exemple de mise en page, aucune catégorie officielle</small></h2>
        <ul className="nd-bracket">{exampleNominees(data).map((m, i) => <li key={m.id} style={g(m.accent)}><span className="nd-bracket__s">{i + 1}</span><Pic m={m} face={face} /><b>{nm(m.name)}</b><span className="nd-chip" style={g(m.accent)}><Glyph rank={m.rank} />{m.rank}</span></li>)}</ul>
      </section>
      {last && <section><h2 className="nd-h2">Dernier palmarès <small>{last.year ?? "non daté"} · distinctions réelles</small></h2><ul className="nd-results">{last.entries.map((e) => <li key={e.key}><span>{e.title}</span><Who ids={e.memberIds} data={data} face={face} /></li>)}</ul></section>}
    </main>
  );
}

/* ───────── Hall of Fame ───────── */
function Hall({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const [open, setOpen] = useState(0);
  const v = vols[open];
  const top = mostAwarded(data.hall);
  const max = top[0]?.count ?? 1;
  return (
    <main className="nd-hall">
      <h1 className="nd-h1">Archives <small>{data.hall.length} distinctions enregistrées</small></h1>
      <div className="nd-years" role="tablist" aria-label="Années">
        {vols.map((x, i) => <button key={String(x.year)} role="tab" aria-selected={i === open} onClick={() => setOpen(i)}><b>{x.year ?? "N/D"}</b><span style={{ ["--n" as string]: x.entries.length } as CSSProperties} /><small>{x.entries.length}</small></button>)}
      </div>
      {v && <ul className="nd-results">{v.entries.map((e) => <li key={e.key}><span>{e.title}</span>{e.description && <em>{e.description}</em>}<Who ids={e.memberIds} data={data} face={face} /></li>)}</ul>}
      <section><h2 className="nd-h2">Classement des distinctions</h2><ol className="nd-lb">{top.map(({ id, count }, i) => { const n = data.names[id]; return n ? <li key={id} style={g(n.accent)}><span className="nd-lb__p">{i + 1}</span><Pic m={n} face={face} /><b>{nm(n.name)}</b><i style={{ ["--v" as string]: `${(count / max) * 100}%` } as CSSProperties} /><span>{count}</span></li> : null; })}</ol></section>
    </main>
  );
}

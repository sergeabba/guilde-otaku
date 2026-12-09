"use client";
// A · CROSSOVER CORE. Fond clair, encre, bleu électrique, rouge, jaune. Titres Bricolage
// Grotesque en casse mixte, chiffres Space Grotesk, lecture Manrope. Le menu est une
// mosaïque de modes de jeu de tailles différentes, chacun dans la couleur de sa rubrique.
import { useState, type CSSProperties } from "react";
import type { DirProps } from "./Nakama";
import type { ASMember } from "../all-stars/data";
import { Cut, FaceSwitch, Glyph, Pic, RUBRICS, ANNUAIRE, hasCut, nameScale, openHref, pad3, protoHref, rubricVars, statsOf, tierOfStat, useTwoTap, type Face , nm, hostLine } from "./parts";
import { SORTS, cardCases, daysLabel, exampleNominees, hallVolumes, mostAwarded, rosterView, type Sort } from "./logic";
import { FitBox } from "../all-stars/kit";

const MODES = ["awards", "teams", "fighters", "jeux", "bibliotheque", "wanted", "birthdays", "cinema", "liens", "bons-plans", "atelier", "calendrier"];

export default function A(p: DirProps) {
  const sel = p.data.cast.find((m) => m.id === p.selId)!;
  return (
    <div className="na" data-screen={p.screen}>
      <header className="na-top">
        <a className="na-logo" href={protoHref({ d: "a", s: "home", face: p.face })}>Guilde <b>Otaku</b></a>
        <nav className="na-top__nav" aria-label="Rubriques">
          <a href={protoHref({ d: "a", s: "roster", face: p.face })} aria-current={p.screen === "roster" ? "page" : undefined}>Annuaire</a>
          <a href={protoHref({ d: "a", s: "awards", face: p.face })} aria-current={p.screen === "awards" ? "page" : undefined}>Awards</a>
          <a href={protoHref({ d: "a", s: "hall", face: p.face })} aria-current={p.screen === "hall" ? "page" : undefined}>Hall of Fame</a>
        </nav>
      </header>
      {p.screen === "home" && <Home {...p} sel={sel} />}
      {p.screen === "roster" && <Roster {...p} />}
      {p.screen === "perso" && <Perso {...p} m={sel} />}
      {p.screen === "carte" && <Cards {...p} sel={sel} />}
      {p.screen === "awards" && <Awards {...p} />}
      {p.screen === "hall" && <Hall {...p} />}
    </div>
  );
}

type S = DirProps & { sel: ASMember };

/* ───────── Accueil ───────── */
function Home({ data, face, sel: _sel }: S) {
  const star = data.cast.find((m) => m.id === data.star) ?? data.cast[0];
  const modes = MODES.map((id) => RUBRICS.find((r) => r.id === id)!).filter(Boolean);
  const two = useTwoTap<string>(modes[0].id);
  const cur = modes.find((r) => r.id === two.cur) ?? modes[0];
  const hostOf = (id: string) => data.cast.find((m) => m.id === data.entries.find((e) => e.id === id)?.host);
  const host = hostOf(cur.id);
  const why = data.entries.find((e) => e.id === cur.id)?.why;
  const fs = (f: Face) => protoHref({ d: "a", s: "home", face: f });
  return (
    <main className="na-home">
      <section className="na-hero" style={{ ["--g" as string]: star.accent } as CSSProperties}>
        <div className="na-hero__slab" aria-hidden="true" />
        <div className={`na-hero__fig${hasCut(star, face) ? " is-cut" : ""}`}><Cut m={star} face={face} eager /></div>
        <div className="na-hero__txt">
          <p className="na-kicker">Membre de la semaine · semaine {data.week}</p>
          <h1 className="na-hero__name" style={{ ["--fs" as string]: nameScale(star.name, 1, 0.55) }}>{nm(star.name)}</h1>
          <p className="na-hero__meta"><span className="na-grade" style={{ ["--g" as string]: star.accent } as CSSProperties}><Glyph rank={star.rank} />{star.rank}</span><span>N° {pad3(star.no)}</span>{star.series && <span>{star.series.title}</span>}</p>
          <p className="na-hero__lede">{star.lede}</p>
          <div className="na-hero__act">
            <a className="na-btn" href={protoHref({ d: "a", s: "perso", m: star.id, face })}>Voir sa fiche</a>
            <FaceSwitch face={face} href={fs} className="na-face" />
          </div>
        </div>
      </section>

      <section className="na-modes" aria-labelledby="na-modes-t">
        <h2 id="na-modes-t" className="na-h2">Choisis ton mode</h2>
        <ul className="na-mosaic">
          <li className="na-tile is-xl" style={rubricVars(ANNUAIRE)}>
            <a href={protoHref({ d: "a", s: "roster", face })}>
              <span className="na-tile__crowd" aria-hidden="true">{data.cast.slice(0, 5).map((c) => <Pic key={c.id} m={c} face={face} />)}</span>
              <span className="na-tile__l">Annuaire</span><span className="na-tile__n">{data.total} membres</span></a>
          </li>
          {modes.map((r, i) => (
            <li key={r.id} className={`na-tile${i === 0 ? " is-l" : i < 3 ? " is-m" : ""}`} style={rubricVars(r)}>
              <a href={r.id === "awards" ? protoHref({ d: "a", s: "awards", face }) : r.href} {...two.bind(r.id)}>
                {hostOf(r.id) && <Pic m={hostOf(r.id)!} face={face} className="na-tile__host" />}
                <span className="na-tile__l">{r.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="na-help" style={rubricVars(cur)} aria-live="polite">
          {host && <Pic m={host} face={face} className="na-help__pic" />}
          <p><b>{cur.label}</b> {cur.blurb}{why && host ? <em> {hostLine(host.first, why)}.</em> : null}</p>
          <a className="na-btn na-btn--sm" href={cur.id === "awards" ? protoHref({ d: "a", s: "awards", face }) : cur.href}>Ouvrir</a>
        </div>
      </section>

      <section className="na-side">
        {data.song && (
          <article className="na-song">
            <p className="na-kicker">Générique du jour</p>
            <div className="na-song__row">
              {data.song.cover && <img src={data.song.cover} alt="" loading="lazy" />}
              <div><h3>{data.song.title}</h3><p>{data.song.artist} · {data.song.anime} · {data.song.year}</p></div>
            </div>
          </article>
        )}
        <article className="na-events">
          <p className="na-kicker">À venir</p>
          <ul>
            {data.birthdays.slice(0, 3).map((b) => <li key={b.id}><span className="na-dot" style={{ background: "#ff6f61" }} />Anniversaire de {b.first}, {daysLabel(b.days)}</li>)}
            <li><span className="na-dot" style={{ background: "#1d3fd8" }} />Awards : aucune édition ouverte pour l&apos;instant</li>
          </ul>
        </article>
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
  const fs = (f: Face) => protoHref({ d: "a", s: "roster", face: f });
  return (
    <main className="na-roster" style={rubricVars(ANNUAIRE)}>
      <div className="na-roster__head">
        <h1 className="na-h1">Annuaire <span>{data.total} membres</span></h1>
        <div className="na-roster__tools">
          <FaceSwitch face={face} href={fs} className="na-face" />
          <div className="na-seg" role="group" aria-label="Affichage">
            <button aria-pressed={view === "compact"} onClick={() => setView("compact")}>Roster</button>
            <button aria-pressed={view === "collection"} onClick={() => setView("collection")}>Collection</button>
          </div>
          <label className="na-sort">Trier <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
        </div>
        <div className="na-grades" role="group" aria-label="Grades">
          <button aria-pressed={!grade} onClick={() => setGrade(null)}>Tous</button>
          {data.grades.map((g) => (
            <button key={g.rank} aria-pressed={grade === g.rank} onClick={() => setGrade(g.rank)} style={{ ["--g" as string]: g.accent } as CSSProperties}>
              <Glyph rank={g.rank} />{g.rank}<small>{g.count}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="na-roster__body">
        {cur && (
          <aside className="na-preview" style={{ ["--g" as string]: cur.accent } as CSSProperties} aria-live="polite">
            <Pic m={cur} face={face} className="na-preview__pic" eager />
            <div className="na-preview__txt">
              <p className="na-preview__no">N° {pad3(cur.id)}</p>
              <h2 style={{ ["--fs" as string]: nameScale(cur.name, 1, 0.6) }}>{nm(cur.name)}</h2>
              <p className="na-grade" style={{ ["--g" as string]: cur.accent } as CSSProperties}><Glyph rank={cur.rank} />{cur.rank}</p>
              {cur.stats && <dl className="na-mini">{statsOf(cur.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {cur.series?.logo && <p className="na-preview__work"><span>Œuvre</span><img src={cur.series.logo} alt={cur.series.title} /></p>}
              <a className="na-btn" href={openHref(dir, cur.id, inCast(cur.id), face)}>Ouvrir la fiche</a>
            </div>
          </aside>
        )}
        <ul className={`na-grid is-${view}`}>
          {list.map((m) => (
            <li key={m.id} style={{ ["--g" as string]: m.accent } as CSSProperties}>
              <a href={openHref(dir, m.id, inCast(m.id), face)} {...two.bind(m.id)}>
                <Pic m={m} face={face} className="na-grid__pic" />
                <span className="na-grid__no">{pad3(m.id)}</span>
                <span className="na-grid__name">{nm(m.name)}</span>
                {view === "collection" && <span className="na-grid__meta"><Glyph rank={m.rank} />{m.rank}{m.awards ? ` · ${m.awards} distinction${m.awards > 1 ? "s" : ""}` : ""}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/* ───────── Personnage ───────── */
function Perso({ data, face, m }: DirProps & { m: ASMember }) {
  const fs = (f: Face) => protoHref({ d: "a", s: "perso", m: m.id, face: f });
  const powers = [m.special && { k: "Coup spécial", n: m.special.name, t: m.special.effect }, m.bankai && { k: "Bankai", n: m.bankai.nom, t: m.bankai.effet, s: m.bankai.sens }, m.domaine && { k: "Extension du territoire", n: m.domaine.nom, t: m.domaine.effet, s: m.domaine.sens }].filter(Boolean) as { k: string; n: string; t: string; s?: string }[];
  return (
    <main className="na-perso" style={{ ["--g" as string]: m.accent } as CSSProperties}>
      <section className="na-perso__stage">
        <div className="na-perso__slab" aria-hidden="true" />
        <div className={`na-perso__fig${hasCut(m, face) ? " is-cut" : ""}`}><Cut m={m} face={face} eager /></div>
        <div className="na-perso__id">
          <p className="na-kicker">N° {pad3(m.no)} · {m.generation}</p>
          <h1 className="na-perso__name" style={{ ["--fs" as string]: nameScale(m.name, 1, 0.5) }}>{nm(m.name)}</h1>
          {m.alias && <p className="na-perso__alias">dit « {m.alias} »</p>}
          <FaceSwitch face={face} href={fs} className="na-face" />
        </div>
      </section>
      <section className="na-perso__info">
        <div className="na-logos">
          <figure><figcaption>Grade</figcaption><span className="na-emb" style={{ ["--g" as string]: m.accent } as CSSProperties}><Glyph rank={m.rank} /></span><b>{m.rank}</b></figure>
          {m.rankLogo && <figure><figcaption>Anime du grade</figcaption><img src={m.rankLogo} alt="" className={m.rankTone === "light" ? "on-ink" : ""} /></figure>}
          {m.series && <figure><figcaption>Œuvre favorite</figcaption>{m.series.logo ? <img src={m.series.logo} alt={m.series.title} className={m.seriesTone === "light" ? "on-ink" : ""} /> : <b>{m.series.title}</b>}</figure>}
        </div>
        {m.stats && (
          <div className="na-stats">
            {statsOf(m.stats).map(([k, v]) => (
              <div key={k} className="na-stat"><span>{k}</span><b>{v}</b><i aria-hidden="true" style={{ ["--v" as string]: `${v}%` } as CSSProperties} /><em title="Lettre dérivée de la valeur">{tierOfStat(v)}</em></div>
            ))}
          </div>
        )}
        {powers.length > 0 && (
          <div className="na-moves">
            {powers.map((x) => <article key={x.k}><p className="na-kicker">{x.k}</p><h3>{x.n}</h3>{x.s && <p className="na-moves__s">{x.s}</p>}<p>{x.t}</p></article>)}
          </div>
        )}
        <dl className="na-facts">
          {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
          {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
          <div><dt>Génération</dt><dd>{m.generation}</dd></div>
          {m.tracks.length > 0 && <div><dt>Musique</dt><dd>{m.tracks.slice(0, 2).map((t) => t.title).join(" · ")}</dd></div>}
        </dl>
        {m.bio && <p className="na-bio">{m.bio}</p>}
        {m.awardsFull.length > 0 && (
          <div className="na-awards"><p className="na-kicker">Distinctions</p><ul>{m.awardsFull.map((a, i) => <li key={i}><b>{a.title}</b>{a.year ? <span>{a.year}</span> : null}</li>)}</ul></div>
        )}
        {m.works.length > 0 && (
          <div className="na-works"><p className="na-kicker">Univers favoris</p><ul>{m.works.slice(0, 8).map((w) => <li key={w.title}>{w.cover ? <img src={w.cover} alt="" loading="lazy" /> : null}<span>{w.title}</span></li>)}</ul></div>
        )}
        <nav className="na-others" aria-label="Autres membres">
          {data.cast.filter((c) => c.id !== m.id).slice(0, 8).map((c) => <a key={c.id} href={protoHref({ d: "a", s: "perso", m: c.id, face })} title={c.name}><Pic m={c} face={face} /></a>)}
        </nav>
      </section>
    </main>
  );
}

/* ───────── Carte ───────── */
export function CardA({ m, face }: { m: ASMember; face: Face }) {
  return (
    <div className="na-card" style={{ ["--g" as string]: m.accent } as CSSProperties}>
      <div className="na-card__win"><Pic m={m} face={face} eager /></div>
      <div className="na-card__band" aria-hidden="true" />
      <span className="na-card__no">{pad3(m.no)}</span>
      <span className="na-card__emb"><Glyph rank={m.rank} /></span>
      <div className="na-card__foot">
        <p className="na-card__rank">{m.rank}</p>
        <h2 style={{ ["--fs" as string]: nameScale(m.name, 1, 0.52) }}>{nm(m.name)}</h2>
        {m.stats && <dl>{statsOf(m.stats).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        <div className="na-card__row">
          {m.series?.logo ? <img src={m.series.logo} alt={m.series.title} className={m.seriesTone === "light" ? "on-ink" : ""} /> : <span>{m.series?.title}</span>}
          {m.awards.length > 0 && <span className="na-card__aw">{m.awards.length} distinction{m.awards.length > 1 ? "s" : ""}</span>}
        </div>
      </div>
    </div>
  );
}
function Cards({ data, sel }: S) {
  return (
    <main className="na-cards">
      <h1 className="na-h1">Cartes <span>1080 × 1350, quatre cas réels</span></h1>
      <ul>{cardCases(data, sel).map((c) => <li key={c.m.id + c.face}><FitBox w={1080} h={1350} max={380}><CardA m={c.m} face={c.face} /></FitBox><p>{c.why} · {c.m.name}</p></li>)}</ul>
    </main>
  );
}

/* ───────── Awards ───────── */
function Awards({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const last = vols.find((v) => v.year) ?? vols[0];
  return (
    <main className="na-aw">
      <section className="na-aw__poster">
        <p className="na-kicker">La cérémonie de la Guilde</p>
        <h1>Guilde Otaku <span>Awards</span></h1>
        <p className="na-aw__state"><b>Aucune édition ouverte.</b> Les catégories de la prochaine édition seront publiées par l&apos;administration.</p>
        <ol className="na-aw__steps"><li><b>1</b>Nominations</li><li><b>2</b>Vote avec ton code</li><li><b>3</b>Cérémonie</li><li><b>4</b>Hall of Fame</li></ol>
      </section>
      <section className="na-aw__noms">
        <h2 className="na-h2">Nominations <small>exemple de mise en page, aucune catégorie officielle</small></h2>
        <ul>{exampleNominees(data).map((m, i) => <li key={m.id} style={{ ["--g" as string]: m.accent } as CSSProperties}><Pic m={m} face={face} /><b>{nm(m.name)}</b><span>Nommé {i + 1}</span></li>)}</ul>
      </section>
      {last && (
        <section className="na-aw__win">
          <h2 className="na-h2">Derniers lauréats <small>{last.year ?? "non datés"} · distinctions réelles des fiches</small></h2>
          <ul>{last.entries.map((e) => (
            <li key={e.key}><p className="na-kicker">{e.title}</p><div className="na-aw__ppl">{e.memberIds.map((id) => { const n = data.names[id]; return n ? <span key={id} style={{ ["--g" as string]: n.accent } as CSSProperties}><Pic m={n} face={face} /><b>{nm(n.name)}</b></span> : null; })}</div></li>
          ))}</ul>
        </section>
      )}
    </main>
  );
}

/* ───────── Hall of Fame ───────── */
function Hall({ data, face }: DirProps) {
  const vols = hallVolumes(data.hall);
  const [open, setOpen] = useState(0);
  const v = vols[open];
  const top = mostAwarded(data.hall);
  return (
    <main className="na-hall">
      <h1 className="na-h1">Hall of Fame <span>{data.hall.length} distinctions réelles</span></h1>
      <div className="na-shelf" role="tablist" aria-label="Volumes">
        {vols.map((x, i) => <button key={String(x.year)} role="tab" aria-selected={i === open} onClick={() => setOpen(i)} style={{ ["--h" as string]: `${150 + x.entries.length * 22}px` } as CSSProperties}><span>{x.year ?? "Sans date"}</span><small>{x.entries.length}</small></button>)}
      </div>
      {v && (
        <section className="na-vol" role="tabpanel">
          <h2>{v.year ? `Volume ${v.year}` : "Distinctions non datées"}</h2>
          <ul>{v.entries.map((e) => (
            <li key={e.key}><h3>{e.title}</h3>{e.description && <p>{e.description}</p>}<div className="na-aw__ppl">{e.memberIds.map((id) => { const n = data.names[id]; return n ? <span key={id} style={{ ["--g" as string]: n.accent } as CSSProperties}><Pic m={n} face={face} /><b>{nm(n.name)}</b></span> : null; })}</div></li>
          ))}</ul>
        </section>
      )}
      <section className="na-top6"><h2 className="na-h2">Les plus distingués</h2><ul>{top.map(({ id, count }) => { const n = data.names[id]; return n ? <li key={id} style={{ ["--g" as string]: n.accent } as CSSProperties}><Pic m={n} face={face} /><b>{nm(n.name)}</b><span>{count}</span></li> : null; })}</ul></section>
    </main>
  );
}

"use client";
// Proposition D : Character Universe. La Guilde présentée comme une franchise d'anime :
// chaque grade est un monde (deux couleurs complémentaires, motif, matière, logo de l'anime
// du grade), chaque membre un personnage jouable (aura de faction, écho de silhouette pour
// le prestige, banderole du nom, gemmes), chaque carte un objet de collection.
// Réfs : One Piece Card Game, DB Legends, Smash, FE Heroes, Bleach Brave Souls et Rebirth of
// Souls, OP Treasure Cruise, Granblue Versus Rising, Honkai Star Rail, Naruto Storm.
// Voir docs/studio/all-stars-d/DIRECTION.md.
import { useState, type CSSProperties, type ReactNode } from "react";
import type { ASData, ASEntry, ASMember } from "./data";
import { Cover, FitBox, RankGlyph, Shot, pad2, pad3, statList, useTwoStep } from "./kit";

type Face = "anime" | "real";
type P = { data: ASData; sel: number; setSel: (id: number) => void };

const RANK_ORDER = ["Fondateur", "Monarque", "Ex Monarque", "Ordre Céleste", "New G dorée", "Futurs Espoirs", "Vieux Briscard", "Fantôme", "Revenant"];
const world = (m: ASMember) => ({ ["--acc" as string]: m.accent }) as CSSProperties;
const wcls = (m: ASMember) => `w-${m.world}`;
/** Nom affiché en grand : sans la parenthèse (« NEVERHOOD ( MR HUNTER) » donne « NEVERHOOD »). */
const heroName = (m: ASMember) => m.name.replace(/\s*\(.*?\)\s*/g, " ").trim();
/** Détourage coupé en haut par l'image d'origine (buste) : collé au bord du cadre, jamais flottant. */
const flushOf = (m: ASMember) => !!m.cut && m.cut.box[1] <= 1;
/** Raison de l'hôte sans répéter son nom quand elle le contient déjà. */
const whyOf = (h: ASMember, why: string) => (why.includes(h.first) ? why : `${h.first} · ${why}`);
const paren = (m: ASMember) => /\(\s*(.*?)\s*\)/.exec(m.name)?.[1] ?? null;
/** Taille du nom selon sa longueur, pour qu'il tienne sur une ligne. */
const fitName = (s: string, max: number, width: number) => Math.min(max, Math.floor(width / Math.max(4, s.length * 0.92)));

export default function VariantD({ data, sel, setSel }: P) {
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  const [face, setFace] = useState<Face>("anime");
  return (
    <div className="d" data-face={face}>
      <FaceSwitch face={face} setFace={setFace} />
      <HomeD data={data} face={face} setSel={setSel} />
      <RosterD data={data} m={m} face={face} setSel={setSel} />
      <CharD m={m} face={face} />
      <BookD m={m} data={data} />
      <section id="carte" className="as-screen d-cardscreen">
        <h2 className="d-sh"><span>05</span> Carte de collection</h2>
        <div className="d-cardrow">
          <FitBox w={1080} h={1350} max={460}><CardD m={m} data={data} face={face} /></FitBox>
          <ul className="d-cardset" aria-label="Autres grades">
            {data.cast.filter((x) => x.id !== m.id).slice(0, 4).map((x) => (
              <li key={x.id}><button type="button" onClick={() => setSel(x.id)} aria-label={`Voir la carte de ${x.name}`}><FitBox w={1080} h={1350} max={150}><CardD m={x} data={data} face={face} /></FitBox></button></li>
            ))}
          </ul>
        </div>
        <p className="as-note"><a href={`/studio/all-stars/carte?v=d&m=${m.id}${face === "real" ? "&face=real" : ""}`}>Ouvrir la carte seule en 1080 x 1350</a>. Le moteur d’export (PNG, JPEG, PDF, formats) sera porté après validation.</p>
      </section>
      <PlancheD m={m} face={face} />
    </div>
  );
}

function FaceSwitch({ face, setFace }: { face: Face; setFace: (f: Face) => void }) {
  return (
    <div className="d-face" role="group" aria-label="Portraits">
      {(["anime", "real"] as const).map((f) => (
        <button key={f} type="button" aria-pressed={face === f} onClick={() => setFace(f)}>{f === "anime" ? "Anime" : "Réel"}</button>
      ))}
    </div>
  );
}

/* ───────── Pièces de la signature ───────── */

/** Personnage en scène : écho de silhouette (prestige), aura de faction, détourage. En mode
 *  Réel, ou sans détourage, le portrait entre dans une fenêtre biseautée du monde. */
function Figure({ m, face, eager = false, echo = true, fill = false, className = "" }: { m: ASMember; face: Face; eager?: boolean; echo?: boolean; fill?: boolean; className?: string }) {
  const cut = face === "anime" && m.cut;
  const flush = flushOf(m);
  // Sans détourage, en mode Réel, ou buste coupé en haut (sauf case remplie) : le portrait
  // entre dans une fenêtre biseautée posée sur le monde, jamais un bord plat qui flotte.
  if (!cut || (flush && !fill)) {
    return (
      <div className={`d-fig d-fig--win${m.prestige ? " is-prestige" : ""} ${className}`}>
        <Shot m={m} kind={cut ? "cut" : face === "real" && m.real ? "real" : "anime"} eager={eager} />
      </div>
    );
  }
  const mask = { WebkitMaskImage: `url(${m.cut!.src})`, maskImage: `url(${m.cut!.src})` } as CSSProperties;
  return (
    <div className={`d-fig d-fig--cut${flush ? " is-flush" : ""} ${className}`}>
      {echo && m.prestige && !flush && <span className="d-echo" style={mask} aria-hidden="true" />}
      <Shot m={m} kind="cut" eager={eager} className="d-aura" />
    </div>
  );
}

/** Tirage incliné de l'autre portrait (carte photo à bord métal, d'après HSR). */
function Print({ m, face, className = "" }: { m: ASMember; face: Face; className?: string }) {
  const kind = face === "real" ? "anime" : "real";
  if (kind === "real" ? !m.real : !m.anime) return null;
  return (
    <figure className={`d-print ${className}`}>
      <Shot m={m} kind={kind} />
      <figcaption>{kind === "real" ? "Réel" : "Anime"}</figcaption>
    </figure>
  );
}

function Plate({ m, big = false }: { m: ASMember; big?: boolean }) {
  return <span className={`d-plate${big ? " d-plate--big" : ""}`}><small>N°</small>{pad3(m.no)}</span>;
}

function Gems({ m, size = "m" }: { m: ASMember; size?: "s" | "m" | "l" }) {
  if (!m.stats) return null;
  return (
    <dl className={`d-gems d-gems--${size}`}>
      {statList(m).map(([k, v]) => (
        <div key={k} className={`d-gem d-gem--${k.toLowerCase()}`}><dd>{v}</dd><dt>{k}</dt></div>
      ))}
    </dl>
  );
}

function Banderole({ m, size = 64 }: { m: ASMember; size?: number }) {
  const n = heroName(m);
  const top = m.alias || paren(m) || m.romaji;
  return (
    <p className="d-band">
      <span className="d-band__top">{top}</span>
      <b className="d-band__n" style={{ ["--fs" as string]: `${fitName(n, size, size * 9)}px`, ["--len" as string]: Math.max(4, n.length * 0.92) }}>{n}</b>
    </p>
  );
}

function Logos({ m, compact = false }: { m: ASMember; compact?: boolean }) {
  return (
    <div className={`d-logos${compact ? " d-logos--c" : ""}`}>
      {m.series?.logo && <figure><img src={m.series.logo} alt={m.series.title} /><figcaption>Personnage tiré de</figcaption></figure>}
      {m.rankLogo && <figure><img src={m.rankLogo} alt={`Anime du grade ${m.rank}`} /><figcaption>Anime du grade</figcaption></figure>}
    </div>
  );
}

function Medal({ m }: { m: ASMember }) {
  return <span className="d-medal" aria-hidden="true"><RankGlyph rank={m.rank} /></span>;
}

/* ───────── Accueil ───────── */

const R_ID: Record<string, string> = { annuaire: "Le roster", wanted: "Primes", teams: "Équipes", jeux: "Arcade", fighters: "Versus", bibliotheque: "Lectures", birthdays: "Fêtes", cinema: "Séances" };

function HomeD({ data, face, setSel }: { data: ASData; face: Face; setSel: (id: number) => void }) {
  const { cur, bind } = useTwoStep(0);
  const host = (id: number) => data.cast.find((x) => x.id === id) ?? data.cast[0];
  const star = host(data.star);
  const e = data.entries[cur];
  const h = host(e.host);
  const crowd = data.cast.filter((x) => x.id !== star.id && x.cut).slice(0, 6);
  return (
    <section id="accueil" className="as-screen d-home">
      <header className="d-mast">
        <img src="/logo-header.png" alt="" width={46} height={40} />
        <p className="d-mast__t"><b>Guilde Otaku</b><span>All Stars</span></p>
        <p className="d-mast__ed"><span>Hebdo n°{data.week}</span><span>Semaine du {data.dateLabel}</span><span>{data.total} membres</span></p>
      </header>
      <div className="d-home__grid">
        <article className={`d-star ${wcls(star)}`} style={world(star)}>
          <div className="d-world" aria-hidden="true">{star.series?.logo && <img src={star.series.logo} alt="" />}</div>
          <p className="d-star__k"><span>Membre de la semaine</span><Plate m={star} /></p>
          <Figure m={star} face={face} eager className="d-star__fig" />
          <Print m={star} face={face} className="d-star__print" />
          <div className="d-star__foot">
            <Banderole m={star} size={68} />
            <p className="d-star__r"><Medal m={star} /> {star.rank} · {star.romaji}</p>
            <p className="d-star__lede">{star.lede}</p>
          </div>
          <ul className="d-crowd" aria-label="La distribution">
            {crowd.map((x) => (
              <li key={x.id} className={wcls(x)} style={world(x)}>
                <a href="#personnage" onClick={() => setSel(x.id)} title={x.name}><Shot m={x} kind="cut" /><span className="gk-sr">{x.name}</span></a>
              </li>
            ))}
          </ul>
        </article>
        <nav className="d-mosaic" aria-label="Rubriques">
          {data.entries.map((x, i) => <Tile key={x.id} x={x} i={i} host={host(x.host)} data={data} on={cur === i} bind={bind(i)} />)}
        </nav>
      </div>
      <p className={`d-ticker ${wcls(h)}`} style={world(h)} aria-live="polite">
        <span className="d-ticker__no">{pad2(cur + 1)}</span>
        <b>{e.label}</b>
        <span>{whyOf(h, e.why)}</span>
        <a href={e.href}>Ouvrir</a>
      </p>
      {data.song && (
        <p className="d-song"><span className="d-song__k">Générique du jour</span><b>{data.song.title}</b><span>{data.song.artist} · {data.song.anime} ({data.song.kind}, {data.song.year})</span><a href={`/?generique=${data.song.index}`}>Écouter</a></p>
      )}
    </section>
  );
}

function Tile({ x, i, host, data, on, bind }: { x: ASEntry; i: number; host: ASMember; data: ASData; on: boolean; bind: ReturnType<ReturnType<typeof useTwoStep>["bind"]> }) {
  const trio = x.id === "annuaire" ? data.cast.filter((c) => c.cut && c.id !== data.star).slice(0, 3) : null;
  return (
    <a href={x.href} className={`d-tile r-${x.id} d-t${i}${on ? " is-on" : ""}`} style={world(host)} {...bind}>
      <span className="d-tile__pat" aria-hidden="true" />
      {trio ? (
        <span className="d-tile__trio">{trio.map((c) => <span key={c.id} className={`${wcls(c)}${flushOf(c) ? " is-flush" : ""}`} style={world(c)}><Shot m={c} kind="cut" /></span>)}</span>
      ) : (
        <span className={`d-tile__host ${wcls(host)}${flushOf(host) ? " is-flush" : ""}`}><Shot m={host} kind={host.cut ? "cut" : "anime"} /></span>
      )}
      <span className="d-tile__no">{pad2(i + 1)}</span>
      <span className="d-tile__l"><small>{R_ID[x.id]}</small>{x.label}</span>
      <span className="d-tile__why">{whyOf(host, x.why)}</span>
    </a>
  );
}

/* ───────── Annuaire ───────── */

function RosterD({ data, m, face, setSel }: { data: ASData; m: ASMember; face: Face; setSel: (id: number) => void }) {
  const worlds = RANK_ORDER.map((r) => ({ r, list: data.cast.filter((x) => x.rank === r) })).filter((w) => w.list.length);
  return (
    <section id="annuaire" className="as-screen d-roster">
      <h2 className="d-sh"><span>02</span> Roster All Stars <small>{data.cast.length} personnages du prototype sur {data.total} membres</small></h2>
      <nav className="d-worldnav" aria-label="Mondes">
        {worlds.map(({ r, list }) => <a key={r} href={`#monde-${list[0].world}`} className={wcls(list[0])} style={world(list[0])}><Medal m={list[0]} /> {r} <i>{list.length}</i></a>)}
      </nav>
      <div className="d-roster__body">
        <ul className="d-slots">
          {worlds.flatMap(({ r, list }) => [
            <li key={r} id={`monde-${list[0].world}`} className={`d-wtile ${wcls(list[0])}`} style={world(list[0])}>
              <span className="d-wtile__pat" aria-hidden="true" />
              <Medal m={list[0]} />
              <b>{r}</b>
              <span className="d-wtile__s">{list[0].romaji}</span>
              <span className="d-wtile__s">{list[0].generation} · {list[0].material}</span>
              {list[0].rankLogo && <img src={list[0].rankLogo} alt={`Anime du grade ${r}`} />}
              <i>{list.length} {list.length > 1 ? "membres" : "membre"}</i>
            </li>,
            ...list.map((x) => (
              <li key={x.id} className={wcls(x)} style={world(x)}>
                <button type="button" className="d-slot" aria-pressed={x.id === m.id} onClick={() => setSel(x.id)}>
                  <span className="d-slot__pat" aria-hidden="true" />
                  {x.series?.logo && <img className="d-slot__wm" src={x.series.logo} alt="" aria-hidden="true" />}
                  <span className="d-slot__fig"><Figure m={x} face={face} echo={false} fill /></span>
                  <Plate m={x} />
                  <span className="d-slot__n">{heroName(x)}</span>
                  {x.awards.length > 0 && <span className="d-slot__aw" title={`${x.awards.length} distinctions`}>{x.awards.length}</span>}
                </button>
              </li>
            )),
          ])}
        </ul>
        <aside className={`d-pick ${wcls(m)}`} style={world(m)} aria-live="polite" key={m.id}>
          <div className="d-pick__art"><Figure m={m} face={face} /></div>
          <Plate m={m} />
          <Banderole m={m} size={44} />
          <p className="d-pick__r"><Medal m={m} /> {m.rank} · {m.romaji}{m.country ? ` · ${m.country}` : ""}</p>
          <Gems m={m} size="s" />
          <Logos m={m} compact />
          <a className="d-go" href="#personnage">Voir le personnage</a>
        </aside>
      </div>
    </section>
  );
}

/* ───────── Personnage ───────── */

function Skill({ k, title, sub, children }: { k: string; title: string; sub?: string; children?: ReactNode }) {
  return (
    <article className={`d-skill d-skill--${k}`}>
      <p className="d-skill__k">{k === "special" ? "Coup spécial" : k === "bankai" ? "Bankai" : k === "domaine" ? "Territoire" : "Palmarès"}</p>
      <h3 className="d-skill__t">{title}</h3>
      {sub && <p className="d-skill__s">{sub}</p>}
      {children}
    </article>
  );
}

function CharD({ m, face }: { m: ASMember; face: Face }) {
  return (
    <section id="personnage" className={`as-screen d-char ${wcls(m)}`} style={world(m)} key={m.id}>
      <div className="d-world d-char__world" aria-hidden="true">{m.series?.logo && <img src={m.series.logo} alt="" />}</div>
      <div className="d-char__left">
        <Plate m={m} big />
        <p className="d-char__rank"><Medal m={m} /><span><b>{m.rank}</b>{m.romaji}</span></p>
        <Gems m={m} size="l" />
        <Logos m={m} />
      </div>
      <div className="d-char__stage">
        <Figure m={m} face={face} eager className="d-char__fig" />
        <Print m={m} face={face} className="d-char__print" />
        <div className="d-char__band"><Banderole m={m} size={84} /></div>
      </div>
      <div className="d-char__right">
        <p className="d-char__lede">{m.lede}</p>
        <div className="d-skills">
          {m.special && <Skill k="special" title={m.special.name}><p>{m.special.effect}</p></Skill>}
          {m.bankai && <Skill k="bankai" title={m.bankai.nom} sub={m.bankai.sens}>{m.bankai.effet && <p>{m.bankai.effet}</p>}</Skill>}
          {m.domaine && <Skill k="domaine" title={m.domaine.nom} sub={m.domaine.sens}>{m.domaine.effet && <p>{m.domaine.effet}</p>}</Skill>}
          {m.awards.length > 0 && (
            <Skill k="awards" title={`${m.awards.length} distinction${m.awards.length > 1 ? "s" : ""}`}>
              <ul className="d-ribbons">{m.awards.slice(0, 4).map((a, i) => <li key={i}>{a.title}{a.year ? <i> {a.year}</i> : null}</li>)}</ul>
            </Skill>
          )}
        </div>
      </div>
    </section>
  );
}

/* ───────── Fiche : databook ───────── */

function BookD({ m, data }: { m: ASMember; data: ASData }) {
  const id: [string, string][] = [
    ["Numéro", `N°${pad3(m.no)} (${m.roman})`], ["Grade", m.rank], ["Rōmaji", m.romaji],
    ...(m.generation ? [["Génération", m.generation]] as [string, string][] : []),
    ...(m.country ? [["Pays", m.country]] as [string, string][] : []),
    ...(m.birthday ? [["Anniversaire", m.birthday]] as [string, string][] : []),
    ["Matière de carte", m.material],
    ...(m.series ? [["Œuvre d’origine", m.series.title]] as [string, string][] : []),
  ];
  const total = m.stats ? m.stats.force + m.stats.vitesse + m.stats.technique : 0;
  return (
    <section id="fiche" className={`as-screen d-book ${wcls(m)}`} style={world(m)} key={m.id}>
      <div className="d-book__spread">
        <span className="d-book__tab" aria-hidden="true"><RankGlyph rank={m.rank} />{m.rank}</span>
        <div className="d-book__l">
          <p className="d-book__run"><span>Guilde Otaku · Character databook</span><span>Data {pad3(m.no)}</span></p>
          <h2 className="d-book__n">{heroName(m)}</h2>
          {(m.alias || paren(m)) && <p className="d-book__alias">{m.alias || paren(m)}</p>}
          <div className="d-book__photos">
            <figure className="d-book__ph d-book__ph--a"><Shot m={m} kind="anime" /><figcaption><b>Fig. 1</b> Version anime.</figcaption></figure>
            {m.real && <figure className="d-book__ph d-book__ph--r"><Shot m={m} kind="real" /><figcaption><b>Fig. 2</b> Le membre, version réelle.</figcaption></figure>}
          </div>
          <p className="d-book__quote">{m.lede}</p>
          <p className="d-book__folio">{pad2(m.no * 2)}</p>
        </div>
        <div className="d-book__r">
          <p className="d-book__run"><span>{m.rank} · {m.romaji}</span><span>Semaine {data.week}</span></p>
          <section className="d-box"><h3><i>01</i> Identité</h3><dl className="d-id">{id.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
          {m.stats && (
            <section className="d-box"><h3><i>02</i> Capacités <small>total {total}</small></h3>
              <ul className="d-bars">{statList(m).map(([k, v]) => <li key={k}><span>{k}</span><b style={{ ["--v" as string]: `${v}%` }} /><em>{v}</em></li>)}</ul>
            </section>
          )}
          {(m.special || m.bankai || m.domaine) && (
            <section className="d-box"><h3><i>03</i> Techniques</h3>
              <dl className="d-tech">
                {m.special && <div><dt>Coup spécial</dt><dd><b>{m.special.name}</b> {m.special.effect}</dd></div>}
                {m.bankai && <div><dt>Bankai</dt><dd><b>{m.bankai.nom}</b>{m.bankai.sens ? ` (${m.bankai.sens})` : ""} {m.bankai.effet}</dd></div>}
                {m.domaine && <div><dt>Territoire</dt><dd><b>{m.domaine.nom}</b>{m.domaine.sens ? ` (${m.domaine.sens})` : ""} {m.domaine.effet}</dd></div>}
              </dl>
            </section>
          )}
          <section className="d-box d-box--bio"><h3><i>04</i> Biographie</h3><p>{m.bio}</p></section>
          {m.awardsFull.length > 0 && (
            <section className="d-box"><h3><i>05</i> Palmarès</h3><ol className="d-aw">{m.awardsFull.slice(0, 6).map((a, i) => <li key={i}><b>{a.title}</b>{a.year ? ` · ${a.year}` : ""}{a.description ? <span>{a.description}</span> : null}</li>)}</ol></section>
          )}
          {m.works.length > 0 && (
            <section className="d-box"><h3><i>06</i> Séries favorites</h3><ul className="d-works">{m.works.slice(0, 4).map((w, i) => <li key={i}><Cover src={w.cover} title={w.title} /><span>{w.title}</span></li>)}</ul></section>
          )}
          <div className="d-book__logos"><Logos m={m} /></div>
          <p className="d-book__folio">{pad2(m.no * 2 + 1)}</p>
        </div>
      </div>
    </section>
  );
}

/* ───────── Carte de collection 1080 x 1350 ───────── */

export function CardD({ m, data, face = "anime" }: { m: ASMember; data: ASData; face?: Face }) {
  const n = heroName(m);
  return (
    <div className={`card-d ${wcls(m)}${m.prestige ? " is-prestige" : ""}`} style={world(m)}>
      <div className="card-d__frame">
        <div className="card-d__field">
          <span className="card-d__pat" aria-hidden="true" />
          {m.series?.logo && <img className="card-d__wm" src={m.series.logo} alt="" aria-hidden="true" />}
          <div className="card-d__art"><Figure m={m} face={face} eager /></div>
          <Print m={m} face={face} className="card-d__print" />
          <div className="card-d__top">
            <span className="card-d__no"><small>N°</small>{pad3(m.no)}<i>{m.roman}</i></span>
            <span className="card-d__gem"><RankGlyph rank={m.rank} /></span>
          </div>
          <div className="card-d__band">
            <span>{m.alias || paren(m) || m.romaji}</span>
            <b style={{ fontSize: fitName(n, 104, 900) }}>{n}</b>
            <em><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</em>
          </div>
        </div>
        <div className="card-d__data">
          <Gems m={m} size="m" />
          {m.special ? (
            <div className="card-d__sp"><small>Coup spécial</small><b>{m.special.name}</b><p>{m.special.effect}</p></div>
          ) : m.bankai ? (
            <div className="card-d__sp"><small>Bankai</small><b>{m.bankai.nom}</b><p>{m.bankai.sens}</p></div>
          ) : null}
        </div>
        <div className="card-d__logos">
          {m.series?.logo && <figure><img src={m.series.logo} alt="" /><figcaption>Personnage tiré de</figcaption></figure>}
          {m.awards.length > 0 && <span className="card-d__aw"><b>{m.awards.length}</b> distinction{m.awards.length > 1 ? "s" : ""}</span>}
          {m.rankLogo && <figure><img src={m.rankLogo} alt="" /><figcaption>Anime du grade</figcaption></figure>}
        </div>
        <p className="card-d__foot">
          <img src="/logo-header.png" alt="" width={40} height={35} />
          <b>Guilde Otaku</b><span>N°{pad3(m.no)}</span><span>{m.birthday ?? data.dateLabel}</span>{m.country && <span>{m.country}</span>}<span>{m.material}</span>
        </p>
      </div>
    </div>
  );
}

/* ───────── Planche manga ───────── */

function PlancheD({ m, face }: { m: ASMember; face: Face }) {
  const sfx = m.special?.name ?? m.bankai?.nom ?? heroName(m);
  return (
    <section id="planche" className={`as-screen d-planche ${wcls(m)}`} style={world(m)} key={m.id}>
      <h2 className="d-sh"><span>06</span> Planche manga</h2>
      <div className="d-page">
        <div className="d-pn d-pn--1">
          <span className="d-pn__lines" aria-hidden="true" />
          <Figure m={m} face={face} className="d-pn__fig" />
          <p className="d-bubble">{m.lede}</p>
          <p className="d-capbox"><b>{heroName(m)}</b> {m.rank}, N°{pad3(m.no)}</p>
        </div>
        <div className="d-pn d-pn--2">
          <Shot m={m} kind={face === "real" ? "anime" : "real"} />
          <p className="d-capbox">{face === "real" ? "Version anime" : "Version réelle"}</p>
        </div>
        <div className="d-pn d-pn--3">
          <p className="d-capbox">Fiche de combat</p>
          <Gems m={m} size="s" />
        </div>
        {(m.special || m.bankai) && (
          <div className="d-pn d-pn--4">
            <span className="d-pn__burst" aria-hidden="true" />
            <p className="d-sfx" aria-hidden="true">{sfx}</p>
            <p className="d-capbox">{m.special ? <><b>{m.special.name}</b> {m.special.effect}</> : <><b>Bankai : {m.bankai!.nom}</b> {m.bankai!.sens}</>}</p>
          </div>
        )}
      </div>
    </section>
  );
}

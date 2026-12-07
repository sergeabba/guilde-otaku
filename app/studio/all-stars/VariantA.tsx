"use client";
// Proposition A : Crossover Cinematic. Écran titre de jeu de combat, roster plein écran,
// présentation de personnage en format intro (bandes cinéma), fiche en profil officiel.
// Réfs : GGST intros et fiche Sol, SF6 Sagat, ZZZ sections numérotées, GGST menus.
import type { CSSProperties } from "react";
import type { ASData, ASMember } from "./data";
import { Cover, FitBox, RankGlyph, Shot, pad2, pad3, statList, twoLines, useTwoStep } from "./kit";

type P = { data: ASData; sel: number; setSel: (id: number) => void };
const acc = (m: ASMember) => ({ ["--acc" as string]: m.accent }) as CSSProperties;

export default function VariantA({ data, sel, setSel }: P) {
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  return (
    <>
      <HomeA data={data} />
      <RosterA data={data} m={m} setSel={setSel} />
      <IntroA m={m} />
      <BookA m={m} />
      <section id="carte" className="as-screen as-cardscreen a-cardscreen">
        <h2 className="a-h"><span>05</span> Carte</h2>
        <FitBox w={1080} h={1350}><CardA m={m} data={data} /></FitBox>
        <p className="as-note"><a href={`/studio/all-stars/carte?v=a&m=${m.id}`}>Ouvrir la carte seule en 1080 x 1350</a>. Le moteur d’export (PNG, JPEG, PDF, formats) sera porté après validation.</p>
      </section>
    </>
  );
}

function HomeA({ data }: { data: ASData }) {
  const { cur, setCur, bind } = useTwoStep(0);
  const e = data.entries[cur];
  const host = data.cast.find((x) => x.id === e.host) ?? data.cast[0];
  const star = data.cast.find((x) => x.id === data.star) ?? data.cast[0];
  return (
    <section id="accueil" className="as-screen a-home" style={acc(host)}>
      <header className="a-lb a-lb--top">
        <img src="/logo-header.png" alt="" width={44} height={38} />
        <b>Guilde Otaku</b>
        <span className="a-lb__ed">Hebdo n°{data.week} · semaine du {data.dateLabel}</span>
      </header>
      <div className="a-home__stage">
        <p className="a-home__ghost" aria-hidden="true">{host.first}</p>
        <div className="a-home__fig" key={host.id}><Shot m={host} kind="cut" eager /></div>
        <p className="a-home__week"><span>Membre de la semaine</span><b>{star.name}</b></p>
      </div>
      <div className="a-home__side">
        <ol className="a-home__menu" onKeyDown={(k) => {
          if (k.key === "ArrowDown" || k.key === "ArrowUp") {
            k.preventDefault();
            const n = (cur + (k.key === "ArrowDown" ? 1 : -1) + data.entries.length) % data.entries.length;
            setCur(n);
            (k.currentTarget.querySelectorAll("a")[n] as HTMLElement)?.focus();
          }
        }}>
          {data.entries.map((x, i) => (
            <li key={x.id}><a href={x.href} {...bind(i)}><span className="a-no">{pad2(i + 1)}</span><span className="a-lbl">{x.label}</span></a></li>
          ))}
        </ol>
        <div className="a-home__why" aria-live="polite">
          <span className="a-home__host"><RankGlyph rank={host.rank} /> {host.name}</span>
          <em>{e.why}</em>
          <a className="a-open" href={e.href}>Ouvrir {e.label}</a>
        </div>
      </div>
      <footer className="a-lb a-lb--bot">
        {data.song ? (
          <p><span className="a-lb__k">Générique du jour</span> {data.song.anime} · {data.song.kind} « {data.song.title} », {data.song.artist} <a href={`/?generique=${data.song.index}`}>Écouter</a></p>
        ) : <p><span className="a-lb__k">Générique du jour</span> indisponible</p>}
      </footer>
    </section>
  );
}

function RosterA({ data, m, setSel }: { data: ASData; m: ASMember; setSel: (id: number) => void }) {
  const i = data.cast.findIndex((x) => x.id === m.id);
  const go = (d: number) => setSel(data.cast[(i + d + data.cast.length) % data.cast.length].id);
  const [a, b] = twoLines(m.name);
  return (
    <section id="annuaire" className="as-screen a-roster" style={acc(m)}>
      <h2 className="a-h"><span>02</span> Roster <small>{data.cast.length} membres sur {data.total} pour le prototype</small></h2>
      <div className="a-roster__stage">
        <button type="button" className="a-arrow a-arrow--l" onClick={() => go(-1)} aria-label="Membre précédent">‹</button>
        <div className="a-roster__fig" key={m.id}><Shot m={m} kind="cut" /></div>
        <div className="a-roster__id" key={`id${m.id}`}>
          <p className="a-roster__no">N°{pad3(m.no)}</p>
          <h3 className="a-name">{a}{b && <><br />{b}</>}</h3>
          <p className="a-roster__rank"><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</p>
          {m.stats && (
            <dl className="a-mini">
              {statList(m).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
          <a className="a-open a-open--always" href="#personnage">Présentation</a>
        </div>
        <button type="button" className="a-arrow a-arrow--r" onClick={() => go(1)} aria-label="Membre suivant">›</button>
      </div>
      <ul className="a-roster__grid" aria-label="Choisir un membre">
        {data.cast.map((x) => (
          <li key={x.id} style={acc(x)}>
            <button type="button" aria-pressed={x.id === m.id} onClick={() => setSel(x.id)}>
              <Shot m={x} kind="anime" />
              <span>{x.first}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function IntroA({ m }: { m: ASMember }) {
  const [a, b] = twoLines(m.name);
  const power = m.bankai ? `${m.bankai.nom}${m.bankai.sens ? ` (${m.bankai.sens})` : ""}` : m.special?.name ?? null;
  return (
    <section id="personnage" className="as-screen a-intro" style={acc(m)} key={m.id}>
      <div className="a-intro__fig"><Shot m={m} kind="cut" /></div>
      <div className="a-intro__txt">
        <p className="a-intro__rank"><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</p>
        <h2 className="a-name a-name--xl">{a}{b && <><br />{b}</>}</h2>
        <p className="a-intro__epi">{m.lede}</p>
        <dl className="a-tab">
          <div><dt>Numéro</dt><dd>N°{pad3(m.no)}</dd></div>
          {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
          {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
          {power && <div><dt>Pouvoir</dt><dd>{power}</dd></div>}
        </dl>
        {m.stats && (
          <ul className="a-stats">
            {statList(m).map(([k, v]) => (
              <li key={k}><span>{k}</span><i style={{ ["--v" as string]: v / 100 } as CSSProperties} /><b>{v}</b></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function BookA({ m }: { m: ASMember }) {
  return (
    <section id="fiche" className="as-screen a-book" style={acc(m)}>
      <h2 className="a-h"><span>04</span> Profil officiel <small>N°{pad3(m.no)}</small></h2>
      <div className="a-book__grid">
        <div className="a-book__duo">
          <figure><Shot m={m} kind="real" /><figcaption>Réel</figcaption></figure>
          <figure><Shot m={m} kind="anime" /><figcaption>Anime</figcaption></figure>
        </div>
        <div className="a-book__body">
          <h3 className="a-name">{m.name}</h3>
          <p className="a-intro__epi">{m.lede}</p>
          <dl className="a-tab">
            <div><dt>Grade</dt><dd>{m.rank}</dd></div>
            <div><dt>Rōmaji</dt><dd>{m.romaji}</dd></div>
            {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
            {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
            {m.series && <div><dt>Série du portrait</dt><dd>{m.series.title}</dd></div>}
          </dl>
          {m.bankai && (
            <div className="a-book__power">
              <p className="a-k">Bankai</p>
              <p className="a-book__pn">{m.bankai.nom}</p>
              {m.bankai.sens && <p className="a-book__ps">{m.bankai.sens}</p>}
              {m.bankai.effet && <p>{m.bankai.effet}</p>}
            </div>
          )}
          {m.awards.length > 0 && (
            <div>
              <p className="a-k">Palmarès</p>
              <ol className="a-awards">{m.awards.slice(0, 6).map((x, i) => <li key={i}>{x.title}{x.year ? <span> {x.year}</span> : null}</li>)}</ol>
            </div>
          )}
          {m.works.length > 0 && (
            <div>
              <p className="a-k">Œuvres favorites</p>
              <ul className="a-works">{m.works.slice(0, 5).map((w) => <li key={w.title}><Cover src={w.cover} title={w.title} /><b>{w.title}</b></li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Carte 1080 x 1350 : intro de combat figée. */
export function CardA({ m, data }: { m: ASMember; data: ASData }) {
  const [a, b] = twoLines(m.name);
  return (
    <div className="card-a" style={acc(m)}>
      <div className="card-a__bar card-a__bar--t"><img src="/logo-header.png" alt="" width={66} height={57} /><span>Guilde Otaku · All Stars</span><span>N°{pad3(m.no)}</span></div>
      <p className="card-a__ghost" aria-hidden="true">{m.first}</p>
      <div className="card-a__fig"><Shot m={m} kind="cut" eager /></div>
      <div className="card-a__txt">
        <p className="card-a__rank"><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</p>
        <p className="card-a__name">{a}{b && <><br />{b}</>}</p>
      </div>
      <div className="card-a__bar card-a__bar--b">
        {m.stats ? statList(m).map(([k, v]) => <span key={k}><i>{k}</i><b>{v}</b></span>) : <span><i>Grade</i><b>{m.rank}</b></span>}
        <span className="card-a__wk"><i>Hebdo</i><b>n°{data.week}</b></span>
      </div>
    </div>
  );
}

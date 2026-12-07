"use client";
// Proposition C : Shōnen Editorial. Couverture de magazine datée avec sommaire, répertoire
// de databook, double page d'artbook, page de databook à sections numérotées.
// Réfs : One Piece Color Walk (double page, légende datée), pages série VIZ (étiquette de
// collection), Haikyu!! (blanc et trame), Bleach roster (glyphe par famille).
import type { CSSProperties } from "react";
import type { ASData, ASMember } from "./data";
import { Cover, FitBox, RankGlyph, Shot, pad2, pad3, statList, useTwoStep } from "./kit";

type P = { data: ASData; sel: number; setSel: (id: number) => void };
const acc = (m: ASMember) => ({ ["--acc" as string]: m.accent }) as CSSProperties;

export default function VariantC({ data, sel, setSel }: P) {
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  return (
    <>
      <CoverC data={data} />
      <DirectoryC data={data} m={m} setSel={setSel} />
      <SpreadC m={m} data={data} />
      <DatabookC m={m} />
      <section id="carte" className="as-screen as-cardscreen c-cardscreen">
        <h2 className="c-h"><span>p. 48</span> La carte</h2>
        <FitBox w={1080} h={1350}><CardC m={m} data={data} /></FitBox>
        <p className="as-note"><a href={`/studio/all-stars/carte?v=c&m=${m.id}`}>Ouvrir la carte seule en 1080 x 1350</a>. Le moteur d’export (PNG, JPEG, PDF, formats) sera porté après validation.</p>
      </section>
    </>
  );
}

/** Numéros de page du sommaire : dérivés de l'ordre, comme un vrai magazine. */
const page = (i: number) => 4 + i * 6;

function CoverC({ data }: { data: ASData }) {
  const { cur, bind } = useTwoStep(0);
  const e = data.entries[cur];
  const star = data.cast.find((x) => x.id === data.star) ?? data.cast[0];
  const h = data.cast.find((x) => x.id === e.host) ?? star;
  return (
    <section id="accueil" className="as-screen c-cover" style={acc(star)}>
      <header className="c-mast">
        <p className="c-mast__t">Guilde Otaku</p>
        <p className="c-mast__i"><span>Hebdo</span> n°{data.week} · semaine du {data.dateLabel}</p>
      </header>
      <figure className="c-cover__art">
        <Shot m={star} kind="anime" eager />
        <figcaption>
          <span className="c-label">Membre de la semaine</span>
          <b>{star.name}</b>
          <em>{star.lede}</em>
        </figcaption>
      </figure>
      <nav className="c-toc" aria-label="Sommaire">
        <p className="c-k">Au sommaire</p>
        <ol>
          {data.entries.map((x, i) => (
            <li key={x.id}>
              <a href={x.href} {...bind(i)}><span className="c-pg">{pad2(page(i))}</span><span className="c-tl">{x.label}</span></a>
              {i === cur && <p className="c-inline">{x.why} <a className="c-open" href={x.href}>Lire p. {page(i)}</a></p>}
            </li>
          ))}
        </ol>
        <div className="c-toc__peek" aria-live="polite" style={acc(h)}>
          <Shot m={h} kind="anime" />
          <p><b>{e.label}</b><span>{e.why}</span><a className="c-open" href={e.href}>Lire p. {page(cur)}</a></p>
        </div>
      </nav>
      {data.song && (
        <aside className="c-encart">
          {data.song.cover && <img src={data.song.cover} alt="" width={64} height={64} />}
          <p><span className="c-k">Générique du jour</span><b>« {data.song.title} »</b>{data.song.artist}, {data.song.anime} ({data.song.kind}, {data.song.year}) <a href={`/?generique=${data.song.index}`}>Écouter</a></p>
        </aside>
      )}
    </section>
  );
}

function DirectoryC({ data, m, setSel }: { data: ASData; m: ASMember; setSel: (id: number) => void }) {
  return (
    <section id="annuaire" className="as-screen c-dir">
      <h2 className="c-h"><span>p. {page(0)}</span> Répertoire des membres</h2>
      <p className="c-dir__intro">{data.cast.length} entrées sur {data.total}, classées par ordre d’entrée dans le registre.</p>
      <ol className="c-dir__list">
        {data.cast.map((x) => (
          <li key={x.id} style={acc(x)}>
            <button type="button" aria-pressed={x.id === m.id} onClick={() => setSel(x.id)}>
              <span className="c-dir__no">{pad3(x.no)}</span>
              <span className="c-dir__img"><Shot m={x} kind="anime" /></span>
              <span className="c-dir__txt">
                <b>{x.name}</b>
                <span className="c-dir__rk"><RankGlyph rank={x.rank} /> {x.rank} · <i>{x.romaji}</i></span>
                <span className="c-dir__lede">{x.lede}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SpreadC({ m, data }: { m: ASMember; data: ASData }) {
  return (
    <section id="personnage" className="as-screen c-spread" style={acc(m)} key={m.id}>
      <figure className="c-spread__l">
        <Shot m={m} kind="anime" />
        <figcaption>{m.series ? `Portrait d'après ${m.series.title}` : "Portrait anime"} · planche {pad3(m.no)}</figcaption>
      </figure>
      <div className="c-spread__r">
        <p className="c-label">{m.rank} · {m.romaji}</p>
        <h2 className="c-name">{m.name}</h2>
        <p className="c-spread__lede">{m.lede}</p>
        <figure className="c-spread__real"><Shot m={m} kind="real" /><figcaption>En vrai</figcaption></figure>
        {m.stats && (
          <table className="c-tbl"><tbody>{statList(m).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
        )}
        <p className="c-folio">Guilde Otaku · Hebdo n°{data.week}</p>
      </div>
    </section>
  );
}

function DatabookC({ m }: { m: ASMember }) {
  let n = 0;
  const sec = (t: string) => <h3 className="c-sec"><span>{++n}</span> {t}</h3>;
  return (
    <section id="fiche" className="as-screen c-db" style={acc(m)}>
      <h2 className="c-h"><span>N°{pad3(m.no)}</span> {m.name}</h2>
      <div className="c-db__cols">
        <div>
          {sec("Profil")}
          <table className="c-tbl"><tbody>
            <tr><th>Grade</th><td>{m.rank}</td></tr>
            <tr><th>Rōmaji</th><td>{m.romaji}</td></tr>
            {m.country && <tr><th>Pays</th><td>{m.country}</td></tr>}
            {m.birthday && <tr><th>Anniversaire</th><td>{m.birthday}</td></tr>}
            {statList(m).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
          </tbody></table>
          {sec("Biographie")}
          <p className="c-body">{m.bio}</p>
        </div>
        <div>
          {m.bankai && <>{sec("Pouvoir")}<p className="c-pw"><b>{m.bankai.nom}</b>{m.bankai.sens && <i> « {m.bankai.sens} »</i>}</p>{m.bankai.effet && <p className="c-body">{m.bankai.effet}</p>}</>}
          {m.awards.length > 0 && <>{sec("Palmarès")}<ol className="c-aw">{m.awards.slice(0, 8).map((a, i) => <li key={i}>{a.title}{a.year ? <span>{a.year}</span> : null}</li>)}</ol></>}
          {m.works.length > 0 && <>{sec("Œuvres favorites")}<ul className="c-works">{m.works.slice(0, 6).map((w) => <li key={w.title}><Cover src={w.cover} title={w.title} /><span>{w.title}{w.year ? `, ${w.year}` : ""}</span></li>)}</ul></>}
        </div>
      </div>
    </section>
  );
}

/** Carte 1080 x 1350 : page d'artbook, marge blanche et légende. */
export function CardC({ m, data }: { m: ASMember; data: ASData }) {
  return (
    <div className="card-c" style={acc(m)}>
      <p className="card-c__mast">Guilde Otaku <span>Hebdo n°{data.week}</span></p>
      <div className="card-c__art"><Shot m={m} kind="anime" eager /></div>
      <div className="card-c__cap">
        <p className="card-c__n">{m.name}</p>
        <p className="card-c__r"><RankGlyph rank={m.rank} /> {m.rank} · <i>{m.romaji}</i></p>
        <p className="card-c__l">{m.lede}</p>
      </div>
      <p className="card-c__folio">N°{pad3(m.no)} · {data.dateLabel}</p>
    </div>
  );
}

"use client";
// Proposition B : Urban Roster. Mosaïque d'éclats (un éclat par rubrique), mur de joueurs
// avec le nom en fond, visage scindé réel / anime, fiche de joueur serrée.
// Réfs : Blue Lock (panneaux brisés), NEO (éclats de vitre), Bleach (portrait scindé),
// Bomb Rush (hors-cadre), ZZZ (titre rogné).
import { useState, type CSSProperties } from "react";
import type { ASData, ASMember } from "./data";
import { Cover, FitBox, RankGlyph, Shot, pad2, pad3, statList, useTwoStep } from "./kit";

type P = { data: ASData; sel: number; setSel: (id: number) => void };
const acc = (m: ASMember) => ({ ["--acc" as string]: m.accent }) as CSSProperties;

export default function VariantB({ data, sel, setSel }: P) {
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  return (
    <>
      <HomeB data={data} />
      <WallB data={data} m={m} setSel={setSel} />
      <SplitB m={m} />
      <SheetB m={m} />
      <section id="carte" className="as-screen as-cardscreen b-cardscreen">
        <h2 className="b-title">Carte</h2>
        <FitBox w={1080} h={1350}><CardB m={m} data={data} /></FitBox>
        <p className="as-note"><a href={`/studio/all-stars/carte?v=b&m=${m.id}`}>Ouvrir la carte seule en 1080 x 1350</a>. Le moteur d’export (PNG, JPEG, PDF, formats) sera porté après validation.</p>
      </section>
    </>
  );
}

function HomeB({ data }: { data: ASData }) {
  const { cur, bind } = useTwoStep(0);
  const e = data.entries[cur];
  const host = (id: number) => data.cast.find((x) => x.id === id) ?? data.cast[0];
  const star = host(data.star);
  const h = host(e.host);
  return (
    <section id="accueil" className="as-screen b-home">
      <header className="b-mast">
        <img src="/logo-header.png" alt="" width={44} height={38} />
        <b>Guilde Otaku</b>
        <span>Semaine {data.week} · {data.dateLabel}</span>
      </header>
      <div className="b-home__grid">
        {data.entries.map((x, i) => {
          const hm = host(x.host);
          const isStar = i === 0;
          return (
            <a key={x.id} href={x.href} className={`b-shard b-s${i}${isStar ? " b-shard--star" : ""}`} style={acc(hm)} {...bind(i)}>
              {isStar && <span className="b-shard__ghost" aria-hidden="true">{star.first}</span>}
              <Shot m={hm} kind={isStar ? "cut" : "anime"} eager={isStar} />
              <span className="b-shard__no">{pad2(i + 1)}</span>
              <b className="b-shard__l">{isStar ? <>Membre de la semaine<br /><span>{star.name}</span></> : x.label}</b>
            </a>
          );
        })}
      </div>
      <p className="b-ticker" aria-live="polite" style={acc(h)}>
        <b>{pad2(cur + 1)} {e.label}</b>
        <span>{h.first} · {e.why}</span>
        <a className="b-open" href={e.href}>Ouvrir</a>
      </p>
      {data.song && (
        <p className="b-song"><span>Générique du jour</span> <b>{data.song.title}</b> {data.song.artist} · {data.song.anime} ({data.song.kind}) <a href={`/?generique=${data.song.index}`}>Écouter</a></p>
      )}
    </section>
  );
}

function WallB({ data, m, setSel }: { data: ASData; m: ASMember; setSel: (id: number) => void }) {
  const ranks = [...new Set(data.cast.map((x) => x.rank))];
  const [rank, setRank] = useState<string | null>(null);
  const list = data.cast.filter((x) => !rank || x.rank === rank);
  return (
    <section id="annuaire" className="as-screen b-wallscreen">
      <h2 className="b-title">Roster</h2>
      <div className="b-pills" role="group" aria-label="Filtrer par grade">
        <button type="button" aria-pressed={!rank} onClick={() => setRank(null)}>Tous <i>{data.cast.length}</i></button>
        {ranks.map((r) => <button key={r} type="button" aria-pressed={rank === r} onClick={() => setRank(r)}>{r} <i>{data.cast.filter((x) => x.rank === r).length}</i></button>)}
      </div>
      <ul className="b-wall">
        {list.map((x, i) => (
          <li key={x.id} className={`b-panel b-p${i % 6}`} style={acc(x)}>
            <button type="button" aria-pressed={x.id === m.id} onClick={() => setSel(x.id)}>
              <span className="b-panel__bg" aria-hidden="true">{x.first}</span>
              <Shot m={x} kind={x.cut ? "cut" : "anime"} />
              <span className="b-panel__meta">N°{pad3(x.no)} · {x.rank}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="b-reveal" style={acc(m)} aria-live="polite" key={m.id}>
        <RankGlyph rank={m.rank} />
        <div>
          <p className="b-reveal__n">{m.name}</p>
          <p className="b-reveal__r">{m.rank} · {m.romaji}{m.country ? ` · ${m.country}` : ""}</p>
        </div>
        {m.stats && <dl className="b-nums">{statList(m).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
        <a className="b-open" href="#personnage">Voir</a>
      </div>
    </section>
  );
}

function SplitB({ m }: { m: ASMember }) {
  return (
    <section id="personnage" className="as-screen b-split" style={acc(m)} key={m.id}>
      <div className="b-split__img">
        <div className="b-split__real"><Shot m={m} kind="real" /><span>Réel</span></div>
        <div className="b-split__anime"><Shot m={m} kind="anime" /><span>Anime</span></div>
      </div>
      <p className="b-split__no" aria-hidden="true">{pad3(m.no)}</p>
      <div className="b-split__txt">
        <p className="b-pill"><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</p>
        <h2 className="b-wide">{m.first}</h2>
        <p className="b-split__lede">{m.lede}</p>
        {m.stats && <dl className="b-nums b-nums--xl">{statList(m).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
      </div>
    </section>
  );
}

function SheetB({ m }: { m: ASMember }) {
  const cells: [string, string][] = [
    ["Grade", m.rank], ["Rōmaji", m.romaji],
    ...(m.country ? [["Pays", m.country]] as [string, string][] : []),
    ...(m.birthday ? [["Anniversaire", m.birthday]] as [string, string][] : []),
    ...statList(m).map(([k, v]) => [k, String(v)] as [string, string]),
    ["Distinctions", String(m.awards.length)], ["Séries favorites", String(m.works.length)],
  ];
  return (
    <section id="fiche" className="as-screen b-sheet" style={acc(m)}>
      <div className="b-sheet__head">
        <span className="b-sheet__no">{pad3(m.no)}</span>
        <div>
          <h2 className="b-sheet__n">{m.name}</h2>
          <p className="b-pill"><RankGlyph rank={m.rank} /> {m.rank}</p>
        </div>
        <div className="b-sheet__face"><Shot m={m} kind="anime" /></div>
      </div>
      <dl className="b-cells">{cells.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="b-sheet__cols">
        {m.bankai && (
          <div className="b-box"><p className="b-k">Bankai</p><p className="b-box__t">{m.bankai.nom}</p>{m.bankai.sens && <p className="b-box__s">{m.bankai.sens}</p>}{m.bankai.effet && <p>{m.bankai.effet}</p>}</div>
        )}
        {m.awards.length > 0 && (
          <div className="b-box"><p className="b-k">Palmarès</p><ol className="b-list">{m.awards.slice(0, 6).map((a, i) => <li key={i}><span>{pad2(i + 1)}</span>{a.title}{a.year ? ` · ${a.year}` : ""}</li>)}</ol></div>
        )}
        {m.works.length > 0 && (
          <div className="b-box"><p className="b-k">Favoris</p><ul className="b-covers">{m.works.slice(0, 4).map((w) => <li key={w.title}><Cover src={w.cover} title={w.title} /></li>)}</ul></div>
        )}
      </div>
    </section>
  );
}

/** Carte 1080 x 1350 : carte de joueur moderne. */
export function CardB({ m, data }: { m: ASMember; data: ASData }) {
  return (
    <div className="card-b" style={acc(m)}>
      <div className="card-b__img">
        <span className="card-b__ghost" aria-hidden="true">{m.first}</span>
        <Shot m={m} kind={m.cut ? "cut" : "anime"} eager />
      </div>
      <p className="card-b__no">{pad3(m.no)}</p>
      <div className="card-b__foot">
        <p className="card-b__n" style={{ fontSize: Math.min(120, Math.floor(940 / (m.first.length * 0.98))) }}>{m.first}</p>
        <p className="card-b__r"><RankGlyph rank={m.rank} /> {m.rank} · {m.romaji}</p>
        {m.stats && <dl className="b-nums">{statList(m).map(([k, v]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
      </div>
      <p className="card-b__brand"><img src="/logo-header.png" alt="" width={52} height={45} /> Guilde Otaku · semaine {data.week}</p>
    </div>
  );
}

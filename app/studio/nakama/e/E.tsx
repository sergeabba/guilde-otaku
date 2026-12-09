"use client";
// NAKAMA CROSSOVER, direction E « Anime Unlimited ». Le personnage fait partie du dessin :
// il chevauche le titre, déborde de son aplat, passe devant sa propre carte. Chaque chapitre
// a son encre. Accueil et Personnage ici ; Awards et Hall of Fame dans leurs fichiers.
import type { CSSProperties } from "react";
import type { NCData } from "../data";
import { Cut, FaceSwitch, Glyph, Pic, hostLine, nm, pad3, tierOfStat, useTwoTap } from "../parts";
import { ANNUAIRE, RUBRICS } from "../rubrics";
import { aliasOf, heroName, LogoPlate } from "../../all-stars/d2/parts";
import { editionLabel, lookOf } from "../../all-stars/d3/look";
import { Burst, Rosette, Splash } from "./art";
import { ScaledCard, hasWhole } from "./kit";
import { E_SCREENS, INKS, eHref, type EFace, type EScreen } from "./nav";
import Awards, { type EEdition } from "./Awards";
import Hall from "./Hall";

export interface EProps {
  data: NCData; screen: EScreen; selId: number; face: EFace;
  vol: string | null; page: number; edition: EEdition | null; archives: number; bare: boolean;
}

export default function E(p: EProps) {
  return (
    <div className="nc-root e-root" data-screen={p.screen}>
      {!p.bare && (
        <nav className="nc-proto" aria-label="Prototype">
          <span className="nc-proto__k">Prototype E</span>
          <div className="nc-proto__row">
            {E_SCREENS.map((s) => <a key={s.id} href={eHref({ s: s.id, m: p.selId, face: p.face })} aria-current={s.id === p.screen ? "page" : undefined}>{s.label}</a>)}
          </div>
        </nav>
      )}
      {p.screen === "home" && <Home {...p} />}
      {p.screen === "perso" && <Perso {...p} />}
      {p.screen === "awards" && <Awards data={p.data} face={p.face} edition={p.edition} archives={p.archives} />}
      {p.screen === "hall" && <Hall data={p.data} face={p.face} vol={p.vol} page={p.page} />}
    </div>
  );
}

/* ───────── Accueil : couverture d'artbook + chapitres ───────── */

const CHAPTERS = ["membres", "awards", "fighters", "wanted", "birthdays", "bibliotheque"] as const;

function Home({ data, face }: EProps) {
  const star = data.cast.find((m) => m.id === data.star) ?? data.cast[0];
  const others = data.cast.filter((m) => m.id !== star.id).slice(0, 9);
  const starEntry = data.entries.find((e) => e.host === star.id);
  const chapters = CHAPTERS.map((id) => {
    const r = id === "membres" ? ANNUAIRE : RUBRICS.find((x) => x.id === id)!;
    const entry = data.entries.find((e) => e.id === id);
    const host = entry ? data.cast.find((m) => m.id === entry.host) ?? null : null;
    const href = id === "awards" ? eHref({ s: "awards", face }) : r.href;
    return { id, r, entry, host, href, ink: INKS[id] };
  }).filter((c) => c.r);
  const tt = useTwoTap<string>("");
  const newest = data.hall.find((e) => e.year !== null);
  const whole = hasWhole(star);
  return (
    <main className="e-home">
      <section className="e-cover" style={{ "--acc": star.accent } as CSSProperties} aria-labelledby="e-cover-t">
        <p className="e-cover__issue"><b>Semaine {data.week}</b><span>{data.dateLabel}</span><span>{data.total} membres</span></p>
        <h1 id="e-cover-t" className="e-cover__title"><span className="e-cover__w1">Nakama</span><span className="e-cover__w2">crossover</span></h1>
        <div className={`e-cover__stage${whole ? " is-whole" : " is-flush"}`}>
          <span className="e-cover__slab" aria-hidden="true"><Burst seed={star.id} cx={520} cy={whole ? 360 : 300} inner={whole ? 240 : 300} /></span>
          <Splash seed={star.id + 4} className="e-cover__splash" />
          <Cut m={star} face={face} eager className="e-cover__star" />
        </div>
        <div className="e-cover__cap">
          <p className="e-k">La vedette de la semaine</p>
          <h2 className="e-cover__name">{nm(heroName(star))}</h2>
          <p className="e-cover__rank"><Glyph rank={star.rank} /> <b>{star.rank}</b> <i>{star.romaji}</i></p>
          {starEntry ? <p className="e-cover__why">{hostLine(star.first, starEntry.why)}</p> : star.lede ? <p className="e-cover__why">{star.lede}</p> : null}
          <a className="e-btn" href={eHref({ s: "perso", m: star.id, face })}>Ouvrir sa fiche</a>
        </div>
        <ol className="e-cover__cast" aria-label="La distribution de la semaine">
          {others.map((m, i) => (
            <li key={m.id} style={{ "--acc": m.accent, "--i": i } as CSSProperties}>
              <a href={eHref({ s: "perso", m: m.id, face })} aria-label={`${m.name}, ${m.rank}`}>
                <span className="e-cast__band" aria-hidden="true" />
                {face === "anime" && m.cut ? <Cut m={m} face="anime" className="e-cast__fig" /> : <Pic m={m} face={face} className="e-cast__pic" />}
                <span className="e-cast__name">{nm(m.first || heroName(m))}</span>
              </a>
            </li>
          ))}
        </ol>
        <FaceSwitch face={face} href={(f) => eHref({ s: "home", face: f })} className="e-face" />
      </section>

      <section className="e-chapters" aria-labelledby="e-ch-t">
        <h2 id="e-ch-t" className="e-chapters__t"><span>Chapitres</span><small>Un appui choisit, le second ouvre.</small></h2>
        <ul className="e-mosaic">
          {chapters.map((c, i) => (
            <li key={c.id} className={`e-ch e-ch--${c.id}`} style={{ "--bg": c.ink.bg, "--ink": c.ink.ink, "--on": c.ink.on } as CSSProperties}>
              <a href={c.href} {...tt.bind(c.id)} data-vt-own>
                <span className="e-ch__no">{String(i + 1).padStart(2, "0")}</span>
                <span className="e-ch__label">{c.id === "membres" ? "L'annuaire" : c.r.label}</span>
                <span className="e-ch__blurb">{c.r.blurb}</span>
                {c.id === "birthdays" && data.birthdays.length > 0 && (
                  <span className="e-ch__list">{data.birthdays.slice(0, 3).map((b) => <span key={b.id}><b>{b.first}</b> {b.days === 0 ? "aujourd'hui" : b.days === 1 ? "demain" : `dans ${b.days} j`}</span>)}</span>
                )}
                {c.id === "awards" && newest && (
                  <span className="e-ch__list"><span>Dernière distinction inscrite : <b>{newest.title}</b></span></span>
                )}
                {c.id === "membres" && (
                  <span className="e-ch__wall" aria-hidden="true">{data.roster.map((x, k) => <Pic key={x.id} m={x} face={face} style={{ "--r": k % 5 } as CSSProperties} />)}</span>
                )}
                {c.id === "awards" && <span className="e-ch__seal" aria-hidden="true"><Rosette colors={data.grades.map((g) => g.accent)} label="" /></span>}
                {c.id === "membres" && (
                  <span className="e-ch__list e-ch__grades">{data.grades.map((g) => <span key={g.rank} style={{ "--g": g.accent } as CSSProperties}><Glyph rank={g.rank} />{g.count}</span>)}</span>
                )}
                {c.host && (
                  <>
                    <span className={`e-ch__host${hasWhole(c.host) ? " is-whole" : ""}`} aria-hidden="true">
                      {face === "anime" && c.host.cut ? <Cut m={c.host} face="anime" /> : <Pic m={c.host} face={face} />}
                    </span>
                    {c.entry && <span className="e-ch__bubble">{hostLine(c.host.first, c.entry.why)}</span>}
                  </>
                )}
                <span className="e-ch__go" aria-hidden="true">Ouvrir</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

/* ───────── Personnage : le personnage passe devant sa carte ───────── */

function Perso({ data, selId, face }: EProps) {
  const m = data.cast.find((x) => x.id === selId) ?? data.cast[0];
  const look = lookOf(m);
  const whole = hasWhole(m);
  const alias = aliasOf(m);
  const pow = m.special ? { l: "Coup spécial", n: m.special.name, t: m.special.effect } : m.bankai ? { l: "Bankai", n: m.bankai.nom, t: m.bankai.effet || m.bankai.sens } : m.domaine ? { l: "Territoire", n: m.domaine.nom, t: m.domaine.effet } : null;
  const stats = m.stats ? ([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as const) : null;
  const vars = { "--acc": m.accent, "--ground": look.ground, "--light": look.light, "--paper2": look.paper, "--cink": look.ink } as CSSProperties;
  // Bords coupés du détourage : collé au bord gauche de la scène, et la carte passe devant un
  // bord droit coupé (jamais un trait droit visible au milieu de la composition).
  const edgeL = face === "anime" && !!m.cut && m.cut.box[0] <= 1;
  const edgeR = face === "anime" && !!m.cut && m.cut.box[2] >= 99;
  // Biographie sans répéter l'accroche quand elle commence par elle.
  const rest = (m.bio && m.lede && m.bio.startsWith(m.lede) ? m.bio.slice(m.lede.length) : m.bio === m.lede ? "" : m.bio).replace(/^[\s.;:,]+/, "").trim();
  const name = heroName(m);
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return (
    <main className={`e-perso${whole ? " is-whole" : ""}${face === "real" || !m.cut ? " is-real" : ""}${edgeL ? " edge-l" : ""}${edgeR ? " edge-r" : ""}`} style={vars}>
      <section className="e-perso__scene" aria-label={`${m.name}, portrait`}>
        <span className="e-perso__ground" aria-hidden="true"><Burst seed={m.id * 3} cx={420} cy={380} inner={230} n={110} /></span>
        <b className="e-perso__no" aria-hidden="true">{pad3(m.no)}</b>
        <figure className="e-perso__fig">
          {face === "anime" && m.cut ? <Cut m={m} face="anime" eager className="e-perso__cut" /> : <Pic m={m} face={face} eager className="e-perso__print" />}
        </figure>
        <ScaledCard m={m} data={data} className="e-perso__card" />
      </section>

      <section className="e-perso__sheet">
        <header className="e-perso__id">
          <p className="e-k">{editionLabel(m)} · N°{pad3(m.no)}</p>
          <h1 className="e-perso__name" style={{ "--len": Math.max(longest, 6) } as CSSProperties}>{nm(name)}</h1>
          <p className="e-perso__rank"><Glyph rank={m.rank} /><b>{m.rank}</b><i>{m.romaji}</i>{alias ? <span>« {alias} »</span> : null}</p>
          <FaceSwitch face={face} href={(f) => eHref({ s: "perso", m: m.id, face: f })} className="e-face" />
        </header>

        {stats && (
          <dl className="e-stats" aria-label="Statistiques">
            {stats.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd><b>{v}</b><i title="Rang dérivé de la statistique">{tierOfStat(v)}</i></dd></div>
            ))}
          </dl>
        )}

        {(m.lede || m.bio) && (
          <div className="e-perso__bio">
            {m.lede && <p className="e-perso__lede">{m.lede}</p>}
            {rest && <p>{rest.length > 420 ? `${rest.slice(0, 420).replace(/\s+\S*$/, "")}…` : rest}</p>}
          </div>
        )}

        {pow && (
          <section className="e-pow" aria-label={pow.l}>
            <p className="e-k">{pow.l}</p>
            <h2>{pow.n}</h2>
            {pow.t && <p>{pow.t}</p>}
          </section>
        )}

        <div className="e-perso__logos">
          <LogoPlate src={m.series?.logo ?? null} tone={m.seriesTone} label={m.series ? `Tiré de ${m.series.title}` : "Personnage tiré de"} />
          <LogoPlate src={m.rankLogo} tone={m.rankTone} label="Anime du grade" />
        </div>

        <section className="e-palm" aria-labelledby="e-palm-t">
          <h2 id="e-palm-t" className="e-k">Palmarès</h2>
          {m.awardsFull.length ? (
            <ol>{m.awardsFull.map((a, i) => <li key={i}><i>{a.year ?? "Non daté"}</i><b>{a.title}</b>{a.description ? <span>{a.description}</span> : null}</li>)}</ol>
          ) : <p className="e-none">Aucune distinction inscrite pour l&apos;instant.</p>}
        </section>

        {m.works.length > 0 && (
          <section className="e-works" aria-labelledby="e-works-t">
            <h2 id="e-works-t" className="e-k">Œuvres favorites</h2>
            <ul>
              {m.works.slice(0, 6).map((w, i) => (
                <li key={i} style={{ "--i": i } as CSSProperties}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {w.cover ? <img src={w.cover} alt="" loading="lazy" decoding="async" /> : <span className="e-works__none" />}
                  <span>{w.title}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </section>

      <nav className="e-select" aria-label="Changer de personnage">
        <ul>
          {data.cast.map((x) => (
            <li key={x.id} style={{ "--acc": x.accent } as CSSProperties}>
              <a href={eHref({ s: "perso", m: x.id, face })} aria-current={x.id === m.id ? "page" : undefined} aria-label={x.name} data-vt-own>
                <Pic m={x} face="anime" />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}


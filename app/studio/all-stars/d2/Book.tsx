"use client";
// ALL STARS D.2 : Character Databook. Double page de guide officiel, encre + la couleur du
// grade. Deux mises en page qui alternent selon le membre (illustration à gauche ou à
// droite), illustration principale et secondaire légendées, profil en marge, capacités en
// graphique, techniques illustrées (scènes de pouvoir), biographie une seule fois, palmarès
// daté, univers favoris, logos. Sur téléphone : un parcours de lecture vertical.
import type { CSSProperties } from "react";
import PowerScene from "../../../components/member/PowerScene";
import type { ASData, ASMember } from "../data";
import { Cover, FitBox, RankGlyph, Shot, pad2, pad3 } from "../kit";
import { Logos, Rosace, StatRose, aliasOf, flushOf, gradeVars, heroName, type Face } from "./parts";

export function Databook({ m, data, face }: { m: ASMember; data: ASData; face: Face }) {
  const mirror = m.id % 2 === 0;
  const powers = [
    m.special && { kind: "special" as const, nom: m.special.name, sens: "Attaque spéciale", effet: m.special.effect },
    m.bankai && { kind: "bankai" as const, nom: m.bankai.nom, sens: m.bankai.sens, effet: m.bankai.effet },
    m.domaine && { kind: "domaine" as const, nom: m.domaine.nom, sens: m.domaine.sens, effet: m.domaine.effet },
  ].filter(Boolean) as { kind: "special" | "bankai" | "domaine"; nom: string; sens: string; effet: string }[];
  const main = face === "real" && m.real ? "real" : m.cut ? "cut" : "anime";
  const second = main === "real" ? "anime" : "real";
  const profile: [string, string][] = [
    ["Numéro", `N°${pad3(m.no)} · ${m.roman}`], ["Grade", `${m.rank} (${m.romaji})`], ["Génération", m.generation],
    ...(m.country ? [["Pays", m.country]] as [string, string][] : []),
    ...(m.birthday ? [["Anniversaire", m.birthday]] as [string, string][] : []),
    ["Matière", m.material],
    ...(m.series ? [["Tiré de", m.series.title]] as [string, string][] : []),
  ];
  const bio = m.bio.trim();
  return (
    <article className={`db${mirror ? " is-mirror" : ""}`} style={gradeVars(m)}>
      <div className="db-spread">
        <span className="db-tab" aria-hidden="true"><RankGlyph rank={m.rank} />{m.rank}</span>
        <section className="db-page db-a">
          <p className="db-run"><span>Guilde Otaku · Character Databook</span><span>Data {pad3(m.no)}</span></p>
          <header className="db-head">
            <p className="db-kick">Fiche {pad3(m.no)} · {m.generation}</p>
            <h1>{heroName(m)}</h1>
            {aliasOf(m) && <p className="db-alias">« {aliasOf(m)} »</p>}
          </header>
          <figure className={`db-fig1 is-${main}${main === "cut" && flushOf(m) ? " is-flush" : ""}`}>
            <span className="db-fig1__bg" aria-hidden="true"><Rosace m={m} rings={14} /></span>
            <Shot m={m} kind={main} eager />
            <figcaption><b>Fig. 1</b> {main === "real" ? "Le membre, version réelle." : `${m.first}, version anime${m.series ? `, d’après ${m.series.title}` : ""}.`}</figcaption>
          </figure>
          {(second === "real" ? m.real : m.anime) && (
            <figure className="db-fig2"><Shot m={m} kind={second} /><figcaption><b>Fig. 2</b> {second === "real" ? "Le membre, version réelle." : "Version anime."}</figcaption></figure>
          )}
          <aside className="db-profile">
            <h2><i>01</i> Profil</h2>
            <dl>{profile.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </aside>
          {m.works.length > 0 && (
            <section className="db-works">
              <h2><i>06</i> Univers favoris</h2>
              <ul>{m.works.slice(0, 6).map((w, i) => <li key={i}><Cover src={w.cover} title={w.title} /><span>{w.title}</span></li>)}</ul>
            </section>
          )}
          <p className="db-folio">{pad2(m.no * 2 + (mirror ? 1 : 0))}</p>
        </section>
        <section className="db-page db-b">
          <p className="db-run"><span>{m.rank} · {m.romaji}</span><span>Semaine {data.week}</span></p>
          {m.stats && (
            <section className="db-cap">
              <h2><i>02</i> Capacités</h2>
              <StatRose m={m} />
              <p className="db-note">Mesures de la fiche, sur 100. Total {m.stats.force + m.stats.vitesse + m.stats.technique}.</p>
            </section>
          )}
          {powers.length > 0 && (
            <section className="db-tech">
              <h2><i>03</i> Techniques</h2>
              <ol>
                {powers.map((p, i) => (
                  <li key={p.kind} style={{ "--i": i } as CSSProperties}>
                    <div className="db-vig"><FitBox w={800} h={480} max={480}><PowerScene kind={p.kind} id={`db-${p.kind}-${m.id}`} seed={m.id} nom={p.nom} sens={p.sens} effet={p.effet} family={m.powerScenes?.[p.kind]?.family} art={m.powerScenes?.[p.kind]?.art ?? (m.cut && !flushOf(m) ? m.cut.src : null)} /></FitBox></div>
                    <p><small>{p.kind === "special" ? "Coup spécial" : p.kind === "bankai" ? "Bankai" : "Territoire"}</small><b>{p.nom}</b>{p.sens && p.kind !== "special" ? <i>{p.sens}</i> : null}{p.effet}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="db-bio">
            <h2><i>04</i> Biographie</h2>
            <p><span className="db-drop">{bio.charAt(0)}</span>{bio.slice(1)}</p>
          </section>
          {m.awardsFull.length > 0 && (
            <section className="db-aw">
              <h2><i>05</i> Palmarès</h2>
              <ol>{m.awardsFull.map((a, i) => <li key={i}><i>{a.year ?? "·"}</i><b>{a.title}</b>{a.description && <span>{a.description}</span>}</li>)}</ol>
            </section>
          )}
          <Logos m={m} className="db-logos" />
          <p className="db-folio">{pad2(m.no * 2 + (mirror ? 0 : 1))}</p>
        </section>
      </div>
    </article>
  );
}

// Fiche de personnage (DA v3) : le membre présenté comme un personnage principal de RPG.
// Plan 1 : nuit, dalle diagonale à la couleur du grade semée d'étoiles, cercle magique du grade.
// Plan 2 : le personnage détouré traverse la dalle et le nom. Plan 3 : statut (lames, chiffres
// géants), puis profil sur parchemin, distinctions, et deux scènes propres au membre : son
// bankai (atmosphère inversée, silhouette d'encre) et son territoire (nom qui tourne autour du
// portrait). Rendu serveur ; la bascule Anime / Réel passe par html[data-face].
import type { ExploMember } from "../../../lib/explo-data";
import type { MemberLink } from "../../../lib/studio-data";
import "../../styles/status-screen.css";
import CercleMagique, { RANK_POINTS } from "../guilde/CercleMagique";
import { RANK_GLYPHS } from "../guilde/glyphs";
import PowerScene from "./PowerScene";
import { Cadre } from "../guilde/Ornement";
import { starTile } from "../guilde/textures";
import FaceToggle from "../FaceToggle";
import { directSrc } from "../../../lib/image-loader";
import { rankRomaji, type Rank } from "../../config/ranks";
import "../../styles/character-sheet.css";
import { OriginLogo, RankAnimeLogo, type Origin } from "./Insignes";

export default function CharacterSheet({ m, links = [], origin = null }: { m: ExploMember; links?: MemberLink[]; origin?: Origin }) {
  const romaji = rankRomaji[m.rank as Rank];
  const art = m.cut?.src ?? m.anime ?? m.real;
  const tile = starTile("rgba(0,0,0,.2)", 30);
  const arts = [
    m.special && { id: "ch-sp", kind: "Coup spécial", name: m.special.name, effect: m.special.effect },
    m.bankai && { id: "ch-bk", kind: "Bankai", name: m.bankai.nom, effect: m.bankai.effet },
    m.domaine && { id: "ch-dom", kind: "Extension du territoire", name: m.domaine.nom, effect: m.domaine.effet },
  ].filter((a): a is { id: string; kind: string; name: string; effect: string } => !!a);
  const stats = m.stats ? (["force", "vitesse", "technique"] as const).map((k) => [k, m.stats![k]] as const) : [];
  return (
    <div className="ch gu-night" style={{ "--ch-acc": m.accent, "--ch-tile": tile } as React.CSSProperties}>
      <section className="st" aria-labelledby="ch-name">
        {/* Mot-titre géant coupé par le haut de l'écran (référence : metaphor-equipe). */}
        <p className="st-word" aria-hidden="true">{m.first}</p>
        <div className="st-band" aria-hidden="true" />

        {/* Figure : debout sur la bande du grade, devant son cercle. Jamais recouverte. */}
        <div className="st-fig">
          <div className="st-circle" aria-hidden="true"><CercleMagique points={RANK_POINTS[m.rank as Rank] ?? 6} seed={m.id} /></div>
          {m.cut && <span className="st-echo face-anime has-real" style={{ WebkitMaskImage: `url(${m.cut.src})`, maskImage: `url(${m.cut.src})` }} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {art && <img className={`st-img${m.cut ? " is-cut" : " is-photo"}${m.real ? " face-anime has-real" : ""}`} src={m.cut ? art : directSrc(art, 960)} alt={`${m.name}, version anime`} fetchPriority="high" style={m.cut ? undefined : { objectPosition: m.animePos, ...(m.animeZoom > 1 ? { transform: `scale(${m.animeZoom})`, transformOrigin: m.animePos } : {}) }} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m.real && <img className="st-img is-photo face-real" src={directSrc(m.real, 960)} alt={`${m.name}, photo`} style={{ objectPosition: m.realPos, ...(m.realZoom > 1 ? { transform: `scale(${m.realZoom})`, transformOrigin: m.realPos } : {}) }} />}
        </div>

        {/* Colonne d'identité : numéro, nom, grade en médaillon, statut, état civil. */}
        <header className="st-id">
          <div className="st-plate">
          <div className="st-title">
          <p className="st-no"><span>Fiche de mage</span><b>N°{String(m.id).padStart(3, "0")}</b></p>
          {(() => {
            const mm = m.name.match(/^(.*?)\s*\((.+)\)\s*$/);
            return (
              <h1 id="ch-name" className="st-name">
                {mm ? <><span className="st-name-main">{mm[1]}</span><span className="st-name-sub">dit {mm[2]}</span></> : <span className="st-name-main">{m.name}</span>}
              </h1>
            );
          })()}
          {m.alias && <p className="st-alias">« {m.alias} »</p>}
          </div>
          <div className="st-rank">
            <span className="st-medal" aria-hidden="true"><svg viewBox="0 0 100 100"><g fill="currentColor">{RANK_GLYPHS[m.rank as Rank]}</g></svg></span>
            <p><b>{m.rank}</b>{romaji && <span>{romaji}</span>}</p>
            <RankAnimeLogo rank={m.rank} className="st-rank-logo" />
          </div>
          </div>
          <OriginLogo origin={origin} className="st-origin" />
          {/* Téléphone : les deux logos côte à côte, chacun avec sa légende (jamais confondus). */}
          <div className="st-logos">
            <span className="st-logo-cell"><small>Anime du grade</small><RankAnimeLogo rank={m.rank} /></span>
            {origin && <OriginLogo origin={origin} label="Personnage tiré de" className="st-logo-cell" />}
          </div>
          {stats.length > 0 && (
            <dl className="st-stats" aria-label="Statut">
              {stats.map(([k, v]) => (
                <div key={k} className="st-stat">
                  <dt>{k}</dt>
                  <dd><i className="st-bar" aria-hidden="true"><b style={{ width: `${Math.max(0, Math.min(100, v))}%` }} /></i><span className="st-num">{v}</span></dd>
                </div>
              ))}
            </dl>
          )}
          <dl className="st-civil">
            {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
            {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
            <div><dt>Édition</dt><dd>{m.edition}</dd></div>
          </dl>
        </header>

        <div className="st-face"><FaceToggle /></div>

        {/* Colonne des arts : le premier pouvoir est « sélectionné » (lame qui déborde vers la
            figure, effet lisible) ; les suivants mènent à leur scène plus bas. */}
        <aside className="st-side">
          {arts.length > 0 && (
            <nav className="st-arts" aria-label="Pouvoirs">
              <h2 className="st-h">Arts</h2>
              <ol>
                {arts.map((a, i) => (
                  <li key={a.id} className={i === 0 ? "is-on" : undefined}>
                    <a href={`#${a.id}`}><small>{a.kind}</small><b>{a.name}</b>{i === 0 && a.effect && <span className="st-effect">{a.effect}</span>}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {m.awards.length > 0 && (
            <section className="st-awards" aria-labelledby="st-aw">
              <h2 id="st-aw" className="st-h">Distinctions <span>{m.awards.length}</span></h2>
              <ul>{m.awards.slice(0, 4).map((a, i) => <li key={i}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0l2.6 7.4H20l-6 4.6 2.3 7.5L10 15l-6.3 4.5L6 12 0 7.4h7.4z" fill="currentColor" /></svg><b>{a.title}</b>{a.year && <small>{a.year}</small>}</li>)}</ul>
              {m.awards.length > 4 && <p className="st-more">et {m.awards.length - 4} autre{m.awards.length - 4 > 1 ? "s" : ""}, dans la fiche</p>}
            </section>
          )}
        </aside>

        {/* Pied : affinités (vrais liens entre membres) et univers favoris (vraies jaquettes). */}
        {(links.length > 0 || m.works.length > 0) && (
          <footer className="st-foot">
            {links.length > 0 && (
              <section className="st-aff" aria-labelledby="st-aff-h">
                <h2 id="st-aff-h" className="st-h">Affinités</h2>
                <ul>{links.map((l) => (
                  <li key={l.id} style={{ "--la": l.accent } as React.CSSProperties}>
                    <a href={`/membres/${l.id}`} title={l.reason}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {l.image ? <img src={directSrc(l.image, 160)} alt="" loading="lazy" style={{ objectPosition: l.pos }} /> : <span className="st-aff-none" />}
                      <b>{l.name.replace(/\s*\(.*$/, "")}</b><small>{l.reason}</small>
                    </a>
                  </li>
                ))}</ul>
              </section>
            )}
            {m.works.length > 0 && (
              <section className="st-works" aria-labelledby="st-works-h">
                <h2 id="st-works-h" className="st-h">Univers favoris</h2>
                <ul>{m.works.slice(0, 6).map((w, i) => (
                  <li key={i} title={w.title}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {w.cover ? <img src={w.cover} alt={w.title} loading="lazy" /> : <span className="st-work-txt">{w.title}</span>}
                  </li>
                ))}</ul>
              </section>
            )}
          </footer>
        )}
      </section>

      {m.bio && (
        <section className="gu-scene is-paper ch-story" aria-label="Récit">
          <div className="ch-sheet">
            <Cadre />
            <p className="ch-bio gu-lettrine">{m.bio}</p>
          </div>
        </section>
      )}

      {m.special && <PowerScene kind="special" id="ch-sp" seed={m.id} nom={m.special.name} sens="Attaque spéciale" effet={m.special.effect} family={m.powerScenes?.special?.family} art={m.powerScenes?.special?.art ?? m.cut?.src ?? art} />}
      {m.bankai && <PowerScene kind="bankai" id="ch-bk" seed={m.id} nom={m.bankai.nom} sens={m.bankai.sens} effet={m.bankai.effet} family={m.powerScenes?.bankai?.family} art={m.powerScenes?.bankai?.art ?? m.cut?.src ?? art} />}
      {m.domaine && <PowerScene kind="domaine" id="ch-dom" seed={m.id} nom={m.domaine.nom} sens={m.domaine.sens} effet={m.domaine.effet} family={m.powerScenes?.domaine?.family} art={m.powerScenes?.domaine?.art ?? m.cut?.src ?? art} />}
    </div>
  );
}

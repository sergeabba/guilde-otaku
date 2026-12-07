"use client";
/* eslint-disable @next/next/no-img-element */

// Les liens de la Guilde. Références : écran des confidents de P5R (liste en lames, rang),
// portraits face à face de P3 Reload, esprit de famille et duos de Fairy Tail, prestige
// narratif de Metaphor. Trois familles strictement séparées :
//   Kizuna  : liens personnels déclarés par l'admin, avec l'accord des deux membres ;
//   Kyōmei  : affinités culturelles, calculées sur les favoris réellement partagés ;
//   Nakama  : communauté (équipes publiées, distinctions qui citent un membre).
import Link from "next/link";
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import GuildeHeader from "../components/GuildeHeader";
import RubricMark from "../components/guilde/RubricMark";
import RomajiLabel from "../components/RomajiLabel";
import { useFace, setFace } from "../../lib/face";
import { KIND_INFO, kindLabel, roleOf, type Affinity, type MemberRelation } from "../../lib/relations-logic";
import "./liens.css";

export interface LinkFace { src: string; pos: string; z: number }
export interface LinkMember { id: number; name: string; rank: string; romaji: string; accent: string; anime: LinkFace | null; real: LinkFace | null }
export interface CommunityGroup { id: number; name: string; sport: string; color: string | null; members: number[] }
export interface Citation { from: number; to: number; award: string }

function Portrait({ m, face, className = "" }: { m: LinkMember | undefined; face: "anime" | "real"; className?: string }) {
  const f = m ? (face === "anime" ? m.anime ?? m.real : m.real ?? m.anime) : null;
  const style: CSSProperties | undefined = f ? { objectPosition: f.pos, ...(f.z > 1 ? { transform: `scale(${f.z})`, transformOrigin: f.pos } : {}) } : undefined;
  return (
    <span className={`ln-face ${className}`} style={{ "--acc": m?.accent ?? "#c9a84c" } as CSSProperties}>
      {f ? <img src={f.src} alt="" loading="lazy" decoding="async" style={style} /> : <b aria-hidden="true">{m?.name.slice(0, 1) ?? "?"}</b>}
    </span>
  );
}

/** Rang du lien : dix losanges, comme un rang de confident ; absent si l'admin n'en a pas fixé. */
function Rank({ level, color }: { level: number | null; color: string }) {
  if (!level) return null;
  return (
    <span className="ln-rank" style={{ "--k": color } as CSSProperties} aria-label={`Rang ${level} sur 10`}>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < level ? "is-on" : ""} />)}
      <b>Rang {level}</b>
    </span>
  );
}

export default function LiensClient({ members, bonds, available, affinities, teams, citations }: {
  members: LinkMember[]; bonds: MemberRelation[]; available: boolean; affinities: Affinity[]; teams: CommunityGroup[]; citations: Citation[];
}) {
  const face = useFace();
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const [sel, setSel] = useState(0);
  const [who, setWho] = useState(0);
  const bond = bonds[sel] ?? null;

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!bonds.length) return;
    const next = e.key === "ArrowDown" ? sel + 1 : e.key === "ArrowUp" ? sel - 1 : e.key === "Home" ? 0 : e.key === "End" ? bonds.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const n = (next + bonds.length) % bonds.length;
    setSel(n);
    (e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")[n])?.focus();
  };

  const shownAff = useMemo(() => {
    // Sans membre choisi : les affinités les plus fortes (deux favoris partagés ou plus, sinon un).
    const strong = affinities.filter((a) => a.shared.length >= 2);
    const list = who ? affinities.filter((a) => a.a === who || a.b === who) : strong.length ? strong : affinities;
    return list.slice(0, who ? 24 : 12);
  }, [affinities, who]);
  const people = useMemo(() => [...members].sort((a, b) => a.name.localeCompare(b.name, "fr")), [members]);

  return (
    <div className="gk-page tone-dark ln-page">
      <GuildeHeader activePage="liens" accentColor="#e0567a" tone="dark" />
      <main>
        <header className="gk-wrap ln-hero">
          <RubricMark rubric="liens" no="05" label="Les liens de la Guilde" romaji="Kizuna" />
          <h1 className="ln-title">Les liens <span>de la Guilde</span></h1>
          <p className="ln-lead">Duos, rivalités, mentors et vieilles amitiés : chaque lien personnel est déclaré par l&apos;admin avec l&apos;accord des deux membres. Les favoris partagés et la vie de la Guilde sont présentés à part, sans jamais se transformer en relation.</p>
          <nav className="ln-jump" aria-label="Familles de liens">
            <a href="#kizuna"><RomajiLabel romaji="Kizuna" fr="Liens personnels" inline /></a>
            <a href="#kyomei"><RomajiLabel romaji="Kyōmei" fr="Affinités culturelles" inline /></a>
            <a href="#nakama"><RomajiLabel romaji="Nakama" fr="Communauté" inline /></a>
            <span className="gk-switch" role="group" aria-label="Portraits">
              <button type="button" aria-pressed={face === "anime"} onClick={() => setFace("anime")}>Anime</button>
              <button type="button" aria-pressed={face === "real"} onClick={() => setFace("real")}>Réel</button>
            </span>
          </nav>
        </header>

        {/* ── Kizuna : écran des liens personnels ─────────────────────────────── */}
        <section id="kizuna" className="gk-wrap ln-section" aria-labelledby="ln-kizuna-h">
          <h2 id="ln-kizuna-h" className="ln-h2"><span className="ln-h2-no"><b>I</b></span><RomajiLabel romaji="Kizuna" fr="Liens personnels" /></h2>
          {bonds.length === 0 ? (
            <div className="ln-empty">
              <div className="ln-empty-rings" aria-hidden="true"><Portrait m={undefined} face={face} /><Portrait m={undefined} face={face} /></div>
              <div>
                <p className="ln-empty-title">{available ? "Aucun lien n'est encore publié." : "Les liens personnels arrivent bientôt."}</p>
                <p>Un lien personnel n&apos;est jamais deviné : ni à partir des favoris, ni du pays, ni du grade. Il est déclaré par l&apos;admin, puis publié seulement quand les deux membres sont d&apos;accord.</p>
                <ul className="ln-kinds">{Object.entries(KIND_INFO).filter(([k]) => k !== "autre").map(([k, v]) => <li key={k} style={{ "--k": v.color } as CSSProperties}><RomajiLabel romaji={v.romaji} fr={v.label} /></li>)}</ul>
              </div>
            </div>
          ) : (
            <div className="ln-social">
              <ul className="ln-list" role="listbox" aria-label="Liens personnels" aria-activedescendant={`ln-b${bond?.id}`} onKeyDown={onListKey}>
                {bonds.map((r, i) => {
                  const info = KIND_INFO[r.kind];
                  const A = byId.get(r.member_a), B = byId.get(r.member_b);
                  return (
                    <li key={r.id} id={`ln-b${r.id}`} role="option" aria-selected={i === sel} tabIndex={i === sel ? 0 : -1}
                      className="ln-row" style={{ "--k": info.color, "--i": i } as CSSProperties}
                      onClick={() => setSel(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(i); } }}>
                      <span className="ln-row-faces"><Portrait m={A} face={face} /><Portrait m={B} face={face} /></span>
                      <span className="ln-row-txt">
                        <b>{r.name ?? kindLabel(r)}</b>
                        <small>{A?.name} {r.reciprocity === "a_vers_b" ? "→" : "&"} {B?.name}</small>
                      </span>
                      <span className="ln-row-kind">{r.kind === "autre" ? "Kizuna" : info.romaji}{r.level ? <small>Rang {r.level}</small> : null}</span>
                    </li>
                  );
                })}
              </ul>

              {bond && (() => {
                const info = KIND_INFO[bond.kind];
                const A = byId.get(bond.member_a), B = byId.get(bond.member_b);
                return (
                  <article key={bond.id} className="ln-stage" style={{ "--k": info.color } as CSSProperties} aria-live="polite">
                    <div className="ln-stage-band" aria-hidden="true" />
                    <Link href={`/membres/${A?.id}`} className="ln-stage-side is-a">
                      <Portrait m={A} face={face} className="is-big" />
                      <span className="ln-stage-name">{A?.name}{roleOf(bond, bond.member_a) && <small>{roleOf(bond, bond.member_a)}</small>}</span>
                    </Link>
                    <Link href={`/membres/${B?.id}`} className="ln-stage-side is-b">
                      <Portrait m={B} face={face} className="is-big" />
                      <span className="ln-stage-name">{B?.name}{roleOf(bond, bond.member_b) && <small>{roleOf(bond, bond.member_b)}</small>}</span>
                    </Link>
                    <div className="ln-stage-core">
                      <span className="ln-stage-kind"><RomajiLabel romaji={bond.kind === "autre" ? "Kizuna" : info.romaji} fr={kindLabel(bond)} /></span>
                      <h3 className="ln-stage-title">{bond.name ?? kindLabel(bond)}</h3>
                      <Rank level={bond.level} color={info.color} />
                      {bond.illustration && <img className="ln-stage-art" src={bond.illustration} alt={`Illustration du lien entre ${A?.name} et ${B?.name}`} loading="lazy" />}
                      {bond.description && <p className="ln-stage-desc">{bond.description}</p>}
                      {bond.moments.length > 0 && (
                        <ol className="ln-moments" aria-label="Histoires communes">
                          {bond.moments.map((mo, j) => <li key={j}>{mo.year && <time>{mo.year}</time>}<span>{mo.title}</span></li>)}
                        </ol>
                      )}
                    </div>
                  </article>
                );
              })()}
            </div>
          )}
        </section>

        {/* ── Kyōmei : affinités culturelles, avec la preuve ─────────────────── */}
        <section id="kyomei" className="gk-wrap ln-section" aria-labelledby="ln-kyomei-h">
          <h2 id="ln-kyomei-h" className="ln-h2"><span className="ln-h2-no"><b>II</b></span><RomajiLabel romaji="Kyōmei" fr="Affinités culturelles" /></h2>
          <p className="ln-note">Calculées uniquement à partir des animes et mangas favoris que deux membres ont réellement en commun. Ce n&apos;est pas une relation : c&apos;est un goût partagé, et la liste des œuvres le prouve.</p>
          <label className="ln-who">
            <span>Voir les affinités de</span>
            <select className="gk-input" value={who} onChange={(e) => setWho(Number(e.target.value))}>
              <option value={0}>Les plus fortes de la Guilde</option>
              {people.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          {shownAff.length === 0 ? <p className="ln-note">Aucun favori en commun pour l&apos;instant.</p> : (
            <ul className="ln-aff">
              {shownAff.map((a) => {
                const A = byId.get(a.a), B = byId.get(a.b);
                return (
                  <li key={`${a.a}-${a.b}`} className="ln-aff-card">
                    <span className="ln-aff-faces"><Portrait m={A} face={face} /><Portrait m={B} face={face} /></span>
                    <span className="ln-aff-names"><Link href={`/membres/${A?.id}`}>{A?.name}</Link> et <Link href={`/membres/${B?.id}`}>{B?.name}</Link></span>
                    <span className="ln-aff-count">{a.shared.length} favori{a.shared.length > 1 ? "s" : ""} en commun</span>
                    <span className="ln-aff-works">{a.shared.join(" · ")}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ── Nakama : la vie de la Guilde ───────────────────────────────────── */}
        <section id="nakama" className="gk-wrap ln-section" aria-labelledby="ln-nakama-h">
          <h2 id="ln-nakama-h" className="ln-h2"><span className="ln-h2-no"><b>III</b></span><RomajiLabel romaji="Nakama" fr="Communauté" /></h2>
          <p className="ln-note">Ce que la Guilde a construit ensemble : les équipes publiées et les distinctions qui citent un autre membre.</p>
          {teams.length === 0 && citations.length === 0 ? <p className="ln-note">Rien à montrer pour l&apos;instant.</p> : (
            <div className="ln-nakama">
              {teams.map((t) => (
                <Link key={t.id} href="/teams" className="ln-team" style={{ "--k": t.color ?? "#4d7dff" } as CSSProperties}>
                  <b>{t.name}</b><small>{t.sport === "foot" ? "Onze de foot" : "Cinq de basket"}</small>
                  <span className="ln-team-faces">{t.members.map((id) => <Portrait key={id} m={byId.get(id)} face={face} />)}</span>
                </Link>
              ))}
              {citations.map((c, i) => {
                const A = byId.get(c.from), B = byId.get(c.to);
                return (
                  <div key={i} className="ln-cite">
                    <span className="ln-aff-faces"><Portrait m={A} face={face} /><Portrait m={B} face={face} /></span>
                    <span><Link href={`/membres/${A?.id}`}>{A?.name}</Link> cite <Link href={`/membres/${B?.id}`}>{B?.name}</Link><small>dans « {c.award} »</small></span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

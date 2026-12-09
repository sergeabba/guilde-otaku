"use client";
// Les liens de la Guilde : trois familles séparées (Kizuna, Kyōmei, Nakama).
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import GuildeHeader from "../components/GuildeHeader";
import RomajiLabel from "../components/RomajiLabel";
import FaceToggle from "../components/FaceToggle";
import { SPORT_LABEL, type Sport } from "../../lib/teams-logic";
import type { LiensData, LinkMember } from "../../lib/liens-view";
import { AffinityRow, BondCard, LinkFaceImg } from "./LiensParts";
import "./liens.css";

const TOP_PAIRS = 18;

export default function LiensClient({ data }: { data: LiensData }) {
  const byId = useMemo(() => new Map(data.members.map((m) => [m.id, m])), [data.members]);
  const [who, setWho] = useState(0);
  const sorted = useMemo(() => [...data.members].sort((a, b) => a.name.localeCompare(b.name, "fr")), [data.members]);
  // Sans filtre : les paires qui partagent le plus d'œuvres ; avec un membre : toutes ses affinités.
  const affinities = useMemo(() => {
    if (who) return data.affinities.filter((x) => x.a === who || x.b === who);
    // Peu de favoris renseignés : on descend à une œuvre en commun plutôt que d'afficher une liste vide.
    const strong = data.affinities.filter((x) => x.shared.length >= 2);
    return (strong.length >= 6 ? strong : data.affinities).slice(0, TOP_PAIRS);
  }, [data.affinities, who]);
  const withFavs = useMemo(() => new Set(data.affinities.flatMap((x) => [x.a, x.b])), [data.affinities]);

  return (
    <div className="gk-page tone-dark lk-page">
      <GuildeHeader activePage="liens" />
      <main id="main" className="lk">
        <header className="gk-wrap lk-head">
          <p className="gk-chapter"><b>Kizuna</b><span>Les liens de la Guilde</span></p>
          <h1 className="gk-display lk-title">Les liens</h1>
          <p className="lk-lede">Ce qui relie les membres de la Guilde, en trois familles qui ne se mélangent pas : les liens déclarés par les intéressés, les goûts réellement partagés, et la vie d&apos;équipe.</p>
          <nav className="lk-toc" aria-label="Familles de liens">
            <a href="#kizuna"><RomajiLabel romaji="Kizuna" fr="Liens personnels" /></a>
            <a href="#kyomei"><RomajiLabel romaji="Kyōmei" fr="Affinités culturelles" /></a>
            <a href="#nakama"><RomajiLabel romaji="Nakama" fr="Vie de communauté" /></a>
          </nav>
          <FaceToggle className="lk-face-toggle" />
        </header>

        <section id="kizuna" className="gk-wrap lk-sec" aria-labelledby="lk-kizuna-title">
          <div className="lk-sec-head">
            <h2 id="lk-kizuna-title" className="gk-display gk-h3">Liens personnels</h2>
            <p>Amitiés, duos, rivalités, mentors : chaque lien est déclaré par l&apos;administration et n&apos;apparaît qu&apos;avec l&apos;accord des deux membres.</p>
          </div>
          {data.bonds.length ? (
            <div className="lk-bonds">{data.bonds.map((r) => <BondCard key={r.id} r={r} byId={byId} />)}</div>
          ) : (
            <p className="lk-empty">Aucun lien publié pour l&apos;instant. Ils apparaîtront ici une fois déclarés et acceptés par les deux membres concernés.</p>
          )}
        </section>

        <section id="kyomei" className="gk-wrap lk-sec" aria-labelledby="lk-kyomei-title">
          <div className="lk-sec-head">
            <h2 id="lk-kyomei-title" className="gk-display gk-h3">Affinités culturelles</h2>
            <p>Calculées uniquement à partir des animes et mangas favoris de chaque fiche. Ce ne sont pas des relations : la liste des œuvres en commun sert de preuve.</p>
          </div>
          <label className="lk-filter">
            <span>Voir les affinités de</span>
            <select className="gk-input" value={who} onChange={(e) => setWho(Number(e.target.value))}>
              <option value={0}>Les paires les plus proches</option>
              {sorted.filter((m) => withFavs.has(m.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          {affinities.length ? (
            <ul className="lk-affs">
              {affinities.map((x) => {
                const [a, b] = who && x.b === who ? [x.b, x.a] : [x.a, x.b];
                return <AffinityRow key={`${x.a}-${x.b}`} a={byId.get(a)} b={byId.get(b)} shared={x.shared} />;
              })}
            </ul>
          ) : (
            <p className="lk-empty">{who ? "Aucun favori en commun avec un autre membre pour l'instant." : "Pas encore assez de favoris renseignés pour rapprocher des membres."}</p>
          )}
        </section>

        <section id="nakama" className="gk-wrap lk-sec" aria-labelledby="lk-nakama-title">
          <div className="lk-sec-head">
            <h2 id="lk-nakama-title" className="gk-display gk-h3">Vie de communauté</h2>
            <p>Les équipes publiées sur la page Teams et les distinctions partagées, telles que saisies dans le palmarès.</p>
          </div>
          {data.teams.length === 0 && data.awards.length === 0 && <p className="lk-empty">Rien à afficher pour l&apos;instant.</p>}
          {data.teams.length > 0 && (
            <ul className="lk-groups" aria-label="Équipes">
              {data.teams.map((t) => (
                <li key={t.id} style={{ "--k": t.color ?? "#4d7dff" } as CSSProperties}>
                  <Link href="/teams" className="lk-group">
                    <small>{SPORT_LABEL[t.sport as Sport] ?? "Équipe"}</small>
                    <b>{t.name}</b>
                    <Faces ids={t.members} byId={byId} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {data.awards.length > 0 && (
            <ul className="lk-groups" aria-label="Distinctions partagées">
              {data.awards.map((a) => (
                <li key={`${a.title}-${a.year ?? ""}`} style={{ "--k": "#c9a84c" } as CSSProperties}>
                  <Link href="/awards#hall" className="lk-group">
                    <small>Distinction{a.year ? ` ${a.year}` : ""}</small>
                    <b>{a.title}</b>
                    <Faces ids={a.members} byId={byId} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

function Faces({ ids, byId }: { ids: number[]; byId: Map<number, LinkMember> }) {
  const shown = ids.slice(0, 8);
  return (
    <span className="lk-faces" aria-label={ids.map((id) => byId.get(id)?.name).filter(Boolean).join(", ")}>
      {shown.map((id) => <LinkFaceImg key={id} m={byId.get(id)} size="sm" />)}
      {ids.length > shown.length && <span className="lk-more">+{ids.length - shown.length}</span>}
    </span>
  );
}

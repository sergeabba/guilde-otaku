"use client";
// Vue « Personnage » de la fiche : le membre présenté comme un personnage jouable.
// Plan 1 : bande oblique à la couleur du grade et prénom géant coupé par le cadre.
// Plan 2 : le portrait (anime ou réel selon la préférence commune) posé sur la bande.
// Plan 3 : identité (numéro, nom, grade, personnage incarné) et jauges de combat.
// Puis l'arsenal : trois scènes qui ne se ressemblent pas (lib/power-scene.ts) :
// attaque spéciale = impact bref, bankai = libération en coupe diagonale, territoire = un monde.
// Rien n'est inventé : chaque scène illustre seulement le texte réel de la fiche.
import type { CSSProperties } from "react";
import type { Member } from "../../../data/members";
import type { Pouvoirs } from "../../../data/pouvoirs";
import { rankRomaji, type Rank } from "../../config/ranks";
import { COUNTRIES, flagUrl } from "../../config/countries";
import { objectPosition } from "../../../lib/member-extras";
import { portraitCharacter, portraitSeries, seriesLogoSrc } from "../../../lib/series-logo";
import { optimizedSrc } from "../../../lib/img";
import { useFacePref } from "../../../lib/face";
import RomajiLabel from "../../components/RomajiLabel";
import PowerScene from "./PowerScene";
import "./character.css";

const STATS: [keyof Member["stats"], string][] = [["force", "Force"], ["vitesse", "Vitesse"], ["technique", "Technique"]];

export default function MemberCharacter({ member, pouvoirs }: { member: Member; pouvoirs: Pouvoirs | null }) {
  const pref = useFacePref();
  const extras = member.extras ?? {};
  const useReal = (pref === "real" && !!member.photo) || !member.animeChar;
  const src = useReal ? member.photo : member.animeChar;
  const pos = useReal ? objectPosition(extras.photoFocus, "50% 20%") : objectPosition(extras.animeFocus, "50% 15%");
  const romaji = rankRomaji[member.rank as Rank];
  const character = portraitCharacter(member);
  const series = portraitSeries(member)?.title ?? null;
  const seriesLogo = series ? seriesLogoSrc(member) : null;
  const country = COUNTRIES.find((c) => c.code === member.country);
  const nm = member.name.match(/^(.*?)\s*[("](.+?)[)"]\s*$/);
  const first = (nm ? nm[1] : member.name).split(/\s+/)[0] ?? member.name;
  const stats = member.stats && STATS.some(([k]) => (member.stats[k] ?? 0) > 0) ? member.stats : null;
  const special = member.special && member.special.name && !["—", "Inconnu"].includes(member.special.name) ? member.special : null;
  const art = src ? optimizedSrc(src, 900) ?? src : null;
  const scenes = [
    special && { kind: "special" as const, nom: special.name, sens: "", effet: special.effect && special.effect !== "—" ? special.effect : "" },
    pouvoirs && { kind: "bankai" as const, ...pouvoirs.bankai },
    pouvoirs && { kind: "domaine" as const, ...pouvoirs.domaine },
  ].filter((x): x is { kind: "special" | "bankai" | "domaine"; nom: string; sens: string; effet: string } => !!x);

  return (
    <div className="ch">
      <section className="ch-stage" aria-labelledby="ch-name">
        <p className="ch-word" aria-hidden="true">{first}</p>
        <span className="ch-band" aria-hidden="true" />
        <figure className="ch-fig">
          {art && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art} alt={`${member.name}, ${useReal ? "photo" : "version anime"}`} style={{ objectPosition: pos }} fetchPriority="high" decoding="async" />
          )}
        </figure>
        <header className="ch-id">
          <p className="ch-no"><span>Fiche de personnage</span><b>N°{String(member.id).padStart(3, "0")}</b></p>
          <h1 id="ch-name" className="ch-name">
            {nm ? <><span>{nm[1]}</span><small>dit {nm[2]}</small></> : <span>{member.name}</span>}
          </h1>
          <p className="ch-rank">
            <b>{member.rank}</b>
            {romaji && <span className="ch-romaji">{romaji}</span>}
          </p>
          {character && (
            <p className="ch-role">
              {seriesLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={seriesLogo} alt={series ?? ""} className="ch-role-logo" loading="lazy" />
              )}
              <span>Incarne <b>{character}</b>{series && !seriesLogo ? <> · {series}</> : null}</span>
            </p>
          )}
          {country && (
            <p className="ch-origin">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={flagUrl(country.code)} alt="" width={22} height={15} /> {country.label}
              {member.birthday && <> · anniversaire le {member.birthday}</>}
            </p>
          )}
          {stats && (
            <dl className="ch-stats">
              {STATS.map(([k, label], i) => {
                const v = Math.max(0, Math.min(100, stats[k] ?? 0));
                return (
                  <div key={k} className="ch-stat" style={{ "--v": v / 100, "--i": i } as CSSProperties}>
                    <dt>{label}</dt>
                    <dd><b>{v}</b><span className="ch-gauge" aria-hidden="true"><i /></span></dd>
                  </div>
                );
              })}
            </dl>
          )}
        </header>
      </section>

      {member.bio && (
        <section className="ch-bio" aria-label="Présentation">
          <p>{member.bio}</p>
        </section>
      )}

      {scenes.length > 0 && (
        <section className="ch-arsenal" aria-labelledby="ch-arsenal-title">
          <header className="ch-arsenal-head">
            <p className="gk-hand">imaginés par la Guilde</p>
            <h2 id="ch-arsenal-title"><RomajiLabel romaji="Bukiko" fr="Arsenal" /></h2>
            <p className="ch-arsenal-lede">
              {scenes.length === 3 ? "Trois techniques, trois mises en scène : un impact, une libération, un monde." : "Ses techniques, chacune avec sa propre mise en scène."}
            </p>
          </header>
          {scenes.map((s) => (
            <PowerScene key={s.kind} id={`ch-ps-${s.kind}`} kind={s.kind} nom={s.nom} sens={s.sens} effet={s.effet}
              art={optimizedSrc(member.animeChar || member.photo, 900) ?? null}
              seed={member.id} />
          ))}
        </section>
      )}
    </div>
  );
}

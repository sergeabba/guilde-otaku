"use client";

// Fiche en planche de manga (cible : design/cibles/planche-manga.md). Une page découpée en
// bandes : la première, le personnage détouré qui sort du cadre et sa bulle ; les bandes
// suivantes en cases à gouttières obliques (photo, fiche de combat, coup spécial ; bankai et
// territoire en sens inverse), onomatopées qui traversent les gouttières, puis palmarès et
// œuvre préférée. Les cases sans données disparaissent, leurs voisines prennent la place.
import Link from "next/link";
import Image from "../../components/GImage";
import type { Member } from "../../../data/members";
import type { Pouvoirs } from "../../../data/pouvoirs";
import { featuredWorks, memberAwards, objectPosition, workTitle } from "../../../lib/member-extras";
import { optimizedSrc } from "../../../lib/img";
import { rankRomaji, type Rank } from "../../config/ranks";
import { COUNTRIES } from "../../config/countries";
import type { ProfileNeighbor } from "./MemberProfileClient";
import { useFace } from "../../../lib/face";
import "./planche.css";
import { seriesOrigin } from "../../../lib/series-logo";
import { OriginLogo, RankAnimeLogo, RankEmblem } from "../../components/member/Insignes";

const STATS: [keyof Member["stats"], string][] = [["force", "Force"], ["vitesse", "Vitesse"], ["technique", "Technique"]];

export default function MemberPlanche({ member, pouvoirs, next, cut = null }: { member: Member; pouvoirs: Pouvoirs | null; next: ProfileNeighbor | null; cut?: { src: string; w: number; h: number } | null }) {
  const extras = member.extras ?? {};
  const awards = memberAwards(member).slice(0, 3);
  const stats = member.stats && STATS.some(([k]) => (member.stats[k] ?? 0) > 0) ? member.stats : null;
  const special = member.special?.name && !["—", "Inconnu"].includes(member.special.name) ? member.special : null;
  const fav = featuredWorks(extras.favoriteAnime ?? [], 1)[0] ?? featuredWorks(extras.favoriteManga ?? [], 1)[0];
  const country = COUNTRIES.find((c) => c.code === member.country);
  const romaji = rankRomaji[member.rank as Rank];
  const origin = seriesOrigin(member);
  // Préférence Anime / Réel du site : le grand portrait suit le choix, la case secondaire
  // montre l'autre version quand elle existe (sinon une seule image, cadrage stable).
  const face = useFace();
  const wantReal = face === "real" && !!member.photo;
  const hero = wantReal ? member.photo : (member.animeChar || member.photo);
  const heroIsAnime = hero === member.animeChar;
  const real = member.animeChar && member.photo ? (heroIsAnime ? member.photo : member.animeChar) : null;
  const caption = [member.birthday && `Anniversaire : ${member.birthday}`, country?.label].filter(Boolean).join(" · ");

  // Le personnage sort de la case seulement en vue Anime avec un détourage vérifié.
  const breakout = heroIsAnime && cut ? cut : null;
  const name = (
    <div className="pl-name">
      <span className="pl-marks"><RankEmblem rank={member.rank} /><RankAnimeLogo rank={member.rank} /></span>
      <small>{member.rank}{romaji ? ` · ${romaji}` : ""}{extras.displayNameRomaji ? ` · ${extras.displayNameRomaji}` : ""}</small>
      <h2>{member.name}</h2>
    </div>
  );

  return (
    <article className="pl-page" aria-label={`Planche de ${member.name}`}>
      {/* Bande 1 : la case d'ouverture et la bulle. */}
      <div className={`pl-strip pl-s1${breakout ? " has-cut" : ""}`}>
        {hero && (
          <section className="pl-p pl-hero">
            <div className="pl-in pl-speed">
              {!breakout && (
                <Image src={hero} alt={`${member.name}, ${heroIsAnime ? "version anime" : "photo"}`} fill priority sizes="(max-width: 699px) 100vw, 620px"
                  style={{ objectFit: "cover", objectPosition: objectPosition(heroIsAnime ? extras.animeFocus : extras.photoFocus, "50% 15%") }} />
              )}
            </div>
            <span className="pl-chap">Chapitre {String(member.id).padStart(2, "0")}</span>
            <OriginLogo origin={origin} plate className="pl-origin" />
            {name}
          </section>
        )}
        {breakout && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pl-cut" src={breakout.src} width={breakout.w} height={breakout.h} alt={`${member.name}, version anime`} />
        )}
        <section className="pl-p pl-bio">
          <div className="pl-in pl-tone">
            <p className="pl-bubble">{member.bio || "…"}</p>
            {caption && <span className="pl-cap">{caption}</span>}
          </div>
        </section>
      </div>

      {(real || stats || special) && (
        <div className="pl-clip">
          <div className="pl-strip pl-s2 is-skew">
            {real && (
              <section className="pl-p pl-real">
                <div className="pl-in">
                  <Image src={real} alt={`${member.name}, ${heroIsAnime ? "photo" : "version anime"}`} fill sizes="(max-width: 699px) 50vw, 320px"
                    style={{ objectFit: "cover", objectPosition: objectPosition(heroIsAnime ? extras.photoFocus : extras.animeFocus, heroIsAnime ? "50% 20%" : "50% 15%") }} />
                  <span className="pl-box">{heroIsAnime ? "Dans la vraie vie…" : "Version anime…"}</span>
                </div>
              </section>
            )}
            {stats && (
              <section className="pl-p pl-stats">
                <div className="pl-in">
                  <h3>Fiche de combat</h3>
                  {STATS.map(([k, label]) => {
                    const v = Math.min(100, member.stats[k] ?? 0);
                    return <div key={k} className="pl-row"><span>{label}</span><i className="pl-bar" aria-hidden="true"><b style={{ width: `${v}%` }} /></i><strong>{v}</strong></div>;
                  })}
                </div>
              </section>
            )}
            {special && (
              <section className="pl-p pl-special">
                <div className="pl-in pl-lines">
                  <small>Coup spécial</small>
                  <h3>{special.name}</h3>
                  {special.effect && special.effect !== "—" && <p>{special.effect}</p>}
                </div>
              </section>
            )}
          </div>
          {special && <span className="pl-sfx pl-sfx-1" aria-hidden="true">Baam&nbsp;!</span>}
        </div>
      )}

      {pouvoirs && (
        <div className="pl-clip">
          <div className="pl-strip pl-s3 is-skew is-rev">
            <section className="pl-p pl-bankai">
              <div className="pl-in pl-lines">
                <p className="pl-kind">Bankai</p>
                <h3 lang="ja-Latn">{pouvoirs.bankai.nom}</h3>
                <p className="pl-sens">{pouvoirs.bankai.sens}</p>
                <p className="pl-effet">{pouvoirs.bankai.effet}</p>
              </div>
            </section>
            <section className="pl-p pl-domaine">
              <div className="pl-in">
                <p className="pl-kind">Extension du territoire</p>
                <h3 lang="ja-Latn">{pouvoirs.domaine.nom}</h3>
                <p className="pl-sens">{pouvoirs.domaine.sens}</p>
                <p className="pl-effet">{pouvoirs.domaine.effet}</p>
              </div>
            </section>
          </div>
          <span className="pl-sfx pl-sfx-2" aria-hidden="true">Ban… kai&nbsp;!</span>
        </div>
      )}

      {(awards.length > 0 || fav) && (
        <div className="pl-strip pl-s4">
          {awards.length > 0 && (
            <section className="pl-p pl-awards">
              <div className="pl-in">
                <h3>Palmarès</h3>
                <ul>{awards.map((a, i) => <li key={i}>{a.title}<small>{[a.year, a.description].filter(Boolean).join(" · ")}</small></li>)}</ul>
              </div>
            </section>
          )}
          {fav && (
            <section className="pl-p pl-fav">
              <div className="pl-in pl-tone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {fav.coverUrl && <img src={optimizedSrc(fav.coverUrl, 256)} alt="" loading="lazy" />}
                <div>
                  <small>{fav.kind === "MANGA" ? "Manga préféré" : "Anime préféré"}{fav.year ? ` · ${fav.year}` : ""}</small>
                  <h3>{workTitle(fav)}</h3>
                  {fav.personalNote && <p className="pl-think">« {fav.personalNote} »</p>}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <footer className="pl-end">
        {next ? <Link href={`/membres/${next.id}`}>Fin du chapitre · Suite : {next.name} →</Link> : <span>Fin du chapitre</span>}
        <span className="pl-hanko">Guilde Otaku</span>
      </footer>
    </article>
  );
}

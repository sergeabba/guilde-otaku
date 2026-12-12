"use client";
/* eslint-disable @next/next/no-img-element */
// Bloc « Affinités et liens » d'une fiche : même univers, affinités (une carte par membre, toutes
// les raisons réunies), puis liens personnels validés (Kizuna).
import Link from "next/link";
import { useMemo } from "react";
import type { MemberLinksData } from "../../lib/liens";
import { AffinityCard, BondCard, CharacterCard } from "./LiensParts";
import { MemberBonds } from "./BondGallery";
import type { BondView } from "../../lib/bonds/view";
import "./liens.css";

export default function MemberLinks({ id, name, slug = String(id), data, cards = [] }: { id: number; name: string; slug?: string; data: MemberLinksData; cards?: BondView[] }) {
  const byId = useMemo(() => new Map(data.people.map((m) => [m.id, m])), [data.people]);
  const u = data.universe;
  const me = byId.get(id);
  return (
    <div className="lk-member">
      {u && u.members.length > 0 && (
        <section className="lk-uni" aria-labelledby="lk-uni-title">
          <header className="lk-uni-head">
            <p className="lk-uni-kicker">Son univers</p>
            <h3 id="lk-uni-title" className="lk-uni-title">
              {u.logo ? <img className="lk-uni-logo" src={u.logo.src} alt={u.label} width={u.logo.w} height={u.logo.h} loading="lazy" decoding="async" /> : u.label}
            </h3>
            <p className="lk-uni-lede">
              {me?.character ? <><b>{me.character}</b> n&apos;est pas seul : </> : null}
              {u.members.length === 1 ? "un autre membre incarne" : `${u.members.length} autres membres incarnent`} un personnage de {u.label}{u.works.length > 1 ? ` (${u.works.join(", ")})` : ""}.
            </p>
            <Link href={`/liens?univers=${encodeURIComponent(u.id)}#univers`} className="lk-uni-more">Tous les univers de la Guilde</Link>
          </header>
          <ul className="lk-chars">
            {u.members.map((x, i) => {
              const m = byId.get(x.id);
              return m ? <CharacterCard key={x.id} m={m} reasons={x.reasons} index={i} /> : null;
            })}
          </ul>
        </section>
      )}
      {data.affinities.length > 0 && (
        <div>
          <h3 className="lk-member-sub">{u?.members.length ? "Autres affinités" : "Affinités"} <small>raisons tirées des fiches</small></h3>
          <ul className="lk-acards">
            {data.affinities.map((x) => <AffinityCard key={x.other} a={byId.get(id)} b={byId.get(x.other)} reasons={x.reasons} from={id} />)}
          </ul>
        </div>
      )}
      {data.bonds.length > 0 && (
        <div>
          <h3 className="lk-member-sub">Liens personnels <small>validés par les deux membres</small></h3>
          <div className="lk-bonds">{data.bonds.map((r) => <BondCard key={r.id} r={r} byId={byId} />)}</div>
        </div>
      )}
      <MemberBonds name={name} slug={slug} views={cards} />
      {!data.affinities.length && !data.bonds.length && !cards.length && !u?.members.length && <p className="lk-empty">Pas encore de point commun relevé pour {name} : il apparaîtra dès qu&apos;un favori, une musique ou un univers sera partagé.</p>}
      <Link href="/liens" className="gk-btn gk-btn--ghost lk-member-more">Tous les liens de la Guilde</Link>
    </div>
  );
}

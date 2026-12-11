"use client";
/* eslint-disable @next/next/no-img-element */
// Bloc « Affinités et liens » d'une fiche : même univers, affinités (une carte par membre, toutes
// les raisons réunies), puis liens personnels validés (Kizuna).
import Link from "next/link";
import { useMemo } from "react";
import type { MemberLinksData } from "../../lib/liens";
import { AffinityCard, BondCard, LinkFaceImg } from "./LiensParts";
import "./liens.css";

export default function MemberLinks({ id, name, data }: { id: number; name: string; data: MemberLinksData }) {
  const byId = useMemo(() => new Map(data.people.map((m) => [m.id, m])), [data.people]);
  const u = data.universe;
  return (
    <div className="lk-member">
      {u && u.members.length > 0 && (
        <section className="lk-universe" aria-label={`Univers ${u.label}`}>
          <div className="lk-universe-head">
            {u.logo ? <img className="lk-universe-logo" src={u.logo.src} alt={u.label} width={u.logo.w} height={u.logo.h} loading="lazy" decoding="async" /> : <b className="lk-universe-name">{u.label}</b>}
            <p>{u.members.length === 1 ? "Un autre membre incarne" : `${u.members.length} autres membres incarnent`} un personnage de cet univers{u.works.length > 1 ? ` (${u.works.join(", ")})` : ""}.</p>
          </div>
          <ul className="lk-universe-faces">
            {u.members.map((mid) => {
              const m = byId.get(mid);
              return m ? (
                <li key={mid}><Link href={`/membres/${mid}`} className="lk-universe-who"><LinkFaceImg m={m} size="lg" /><span>{m.name}</span></Link></li>
              ) : null;
            })}
          </ul>
        </section>
      )}
      {data.affinities.length > 0 && (
        <div>
          <h3 className="lk-member-sub">Affinités <small>raisons tirées des fiches</small></h3>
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
      {!data.affinities.length && !data.bonds.length && !u?.members.length && <p className="lk-empty">Pas encore de point commun relevé pour {name} : il apparaîtra dès qu&apos;un favori, une musique ou un univers sera partagé.</p>}
      <Link href="/liens" className="gk-btn gk-btn--ghost lk-member-more">Tous les liens de la Guilde</Link>
    </div>
  );
}

"use client";
// Bloc « Ses liens » d'une fiche : liens publiés (Kizuna) puis affinités culturelles (Kyōmei).
import Link from "next/link";
import { useMemo } from "react";
import type { MemberLinksData } from "../../lib/liens";
import { AffinityRow, BondCard } from "./LiensParts";
import "./liens.css";

export default function MemberLinks({ id, data }: { id: number; data: MemberLinksData }) {
  const byId = useMemo(() => new Map(data.people.map((m) => [m.id, m])), [data.people]);
  return (
    <div className="lk-member">
      {data.bonds.length > 0 && <div className="lk-bonds">{data.bonds.map((r) => <BondCard key={r.id} r={r} byId={byId} />)}</div>}
      {data.affinities.length > 0 && (
        <div className="lk-member-aff">
          <h3 className="lk-member-sub">Affinités culturelles <small>favoris réellement partagés</small></h3>
          <ul className="lk-affs">
            {data.affinities.map((x) => <AffinityRow key={x.other} a={byId.get(id)} b={byId.get(x.other)} shared={x.shared} />)}
          </ul>
        </div>
      )}
      <Link href="/liens" className="gk-btn gk-btn--ghost lk-member-more">Tous les liens de la Guilde</Link>
    </div>
  );
}

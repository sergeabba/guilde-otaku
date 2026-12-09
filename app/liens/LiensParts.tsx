"use client";
/* eslint-disable @next/next/no-img-element */
// Pièces partagées des liens de la Guilde : page /liens, bloc des fiches et aperçu de l'admin.
import Link from "next/link";
import type { CSSProperties } from "react";
import { insetFace, mainFace, useFace } from "../../lib/face";
import RomajiLabel from "../components/RomajiLabel";
import type { LinkMember } from "../../lib/liens-view";
import { KIND_INFO, kindLabel, roleOf, type MemberRelation } from "../../lib/relations-logic";

export function LinkFaceImg({ m, size = "md" }: { m: LinkMember | undefined; size?: "sm" | "md" | "lg" }) {
  const face = useFace();
  if (!m) return <span className={`lk-face lk-face--${size} is-empty`} aria-hidden="true" />;
  const { pic, isReal } = mainFace(face, m.anime, m.real);
  const inset = size === "lg" ? insetFace(face, isReal, m.real) : null;
  return (
    <span className={`lk-face lk-face--${size}${inset ? " gk-face-host" : ""}`} style={{ "--acc": m.accent } as CSSProperties}>
      {pic ? <img src={pic.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: pic.pos }} /> : <b aria-hidden="true">{m.name.slice(0, 1)}</b>}
      {inset && <span className="gk-face-inset" aria-hidden="true"><img src={inset.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: inset.pos }} /></span>}
    </span>
  );
}

function BondName({ m, role, link }: { m: LinkMember | undefined; role: string | null; link: boolean }) {
  const inner = <><b>{m?.name ?? "Membre"}</b>{role && <small>{role}</small>}</>;
  return link && m ? <Link href={`/membres/${m.id}`} className="lk-who">{inner}</Link> : <span className="lk-who">{inner}</span>;
}

/** Carte d'un lien personnel (Kizuna). `link` = false dans l'aperçu de l'admin. */
export function BondCard({ r, byId, link = true }: { r: MemberRelation; byId: Map<number, LinkMember>; link?: boolean }) {
  const a = byId.get(r.member_a), b = byId.get(r.member_b);
  const info = KIND_INFO[r.kind];
  const ra = roleOf(r, r.member_a), rb = roleOf(r, r.member_b);
  const directed = r.reciprocity === "a_vers_b";

  return (
    <article className="lk-bond" style={{ "--k": info.color } as CSSProperties}>
      <div className="lk-pair">
        <LinkFaceImg m={a} size="lg" />
        <span className={`lk-knot${directed ? " is-directed" : ""}`} aria-hidden="true">
          <svg viewBox="0 0 48 24" width="48" height="24"><path d={directed ? "M4 12h34m-8-8 8 8-8 8" : "M4 12c8-10 16-10 20 0s12 10 20 0"} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <LinkFaceImg m={b} size="lg" />
      </div>
      <div className="lk-bond-body">
        <p className="lk-kind">
          {r.kind === "autre" ? <span className="lk-kind-tag">{kindLabel(r)}</span> : <RomajiLabel romaji={info.romaji} fr={info.label} inline />}
          {r.level != null && <span className="lk-level" title="Rang du lien">Rang {r.level}</span>}
        </p>
        <h3 className="lk-bond-title">{r.name || `${a?.name ?? "?"} et ${b?.name ?? "?"}`}</h3>
        <p className="lk-names"><BondName m={a} role={ra} link={link} /><span aria-hidden="true">{directed ? "→" : "·"}</span><BondName m={b} role={rb} link={link} /></p>
        {r.description && <p className="lk-desc">{r.description}</p>}
        {r.illustration && <img className="lk-illu" src={r.illustration} alt="" loading="lazy" decoding="async" />}
        {r.moments.length > 0 && (
          <ol className="lk-moments" aria-label="Histoires communes">
            {r.moments.map((m, i) => <li key={i}>{m.year && <time>{m.year}</time>}<span>{m.title}</span></li>)}
          </ol>
        )}
      </div>
    </article>
  );
}

/** Une affinité culturelle : deux membres et la liste exacte des œuvres partagées. */
export function AffinityRow({ a, b, shared }: { a: LinkMember | undefined; b: LinkMember | undefined; shared: string[] }) {
  return (
    <li className="lk-aff">
      <span className="lk-aff-faces"><LinkFaceImg m={a} size="sm" /><LinkFaceImg m={b} size="sm" /></span>
      <span className="lk-aff-text">
        <b>{a?.name} <span aria-hidden="true">·</span><span className="gk-sr"> et </span> {b?.name}</b>
        <small>{shared.length} œuvre{shared.length > 1 ? "s" : ""} en commun</small>
        <span className="lk-works">{shared.slice(0, 6).map((t) => <em key={t}>{t}</em>)}{shared.length > 6 && <em>+{shared.length - 6}</em>}</span>
      </span>
    </li>
  );
}

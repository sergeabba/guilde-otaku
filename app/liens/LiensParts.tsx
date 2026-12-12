"use client";
/* eslint-disable @next/next/no-img-element */
// Pièces partagées des liens de la Guilde : page /liens, bloc des fiches et aperçu de l'admin.
import Link from "next/link";
import type { CSSProperties } from "react";
import { insetFace, mainFace, useFace } from "../../lib/face";
import RomajiLabel from "../components/RomajiLabel";
import type { LinkMember } from "../../lib/liens-view";
import { KIND_INFO, kindLabel, roleOf, type MemberRelation } from "../../lib/relations-logic";
import { REASON_LABEL, type Reason, type ReasonKind } from "../../lib/affinity";
import { rankRomaji } from "../config/ranks";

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
export function BondCard({ r, byId, link = true, onCard }: { r: MemberRelation; byId: Map<number, LinkMember>; link?: boolean; onCard?: () => void }) {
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
        {onCard && <button type="button" className="gk-btn gk-btn--sm lk-card-btn" onClick={onCard}>Télécharger la carte de relation</button>}
      </div>
    </article>
  );
}

const REASON_TINT: Record<ReasonKind, string> = {
  univers: "#ff7a3d", saga: "#ff7a3d", favori: "#4d9dff", "favori-saga": "#4d9dff", musique: "#2fc28e", artiste: "#2fc28e", equipe: "#b27bff", distinction: "#e8b84a",
};

/** Les raisons d'une affinité, chacune avec sa famille (univers, favoris, musique, communauté). */
export function ReasonList({ reasons }: { reasons: Reason[] }) {
  return (
    <ul className="lk-reasons">
      {reasons.map((r, i) => (
        <li key={`${r.kind}-${i}`} style={{ "--r": REASON_TINT[r.kind] } as CSSProperties}>
          <small>{REASON_LABEL[r.kind]}</small>
          <span>{r.text}</span>
          {r.detail && <em>{r.detail}</em>}
        </li>
      ))}
    </ul>
  );
}

/** Une carte par paire : toutes les raisons qui rapprochent deux membres, réunies. */
export function AffinityCard({ a, b, reasons, from }: { a: LinkMember | undefined; b: LinkMember | undefined; reasons: Reason[]; from?: number }) {
  const solo = from != null;
  const other = solo ? (a?.id === from ? b : a) : null;
  const tint = REASON_TINT[reasons[0]?.kind ?? "favori"];
  return (
    <li className={`lk-acard${solo ? " is-solo" : ""}`} style={{ "--r": tint } as CSSProperties}>
      <div className="lk-acard-faces">
        {solo ? <LinkFaceImg m={other ?? undefined} size="lg" /> : <><LinkFaceImg m={a} size="md" /><LinkFaceImg m={b} size="md" /></>}
      </div>
      <div className="lk-acard-body">
        <h3 className="lk-acard-title">
          {solo
            ? (other ? <Link href={`/membres/${other.id}`}>{other.name}</Link> : "Membre")
            : <>{a ? <Link href={`/membres/${a.id}`}>{a.name}</Link> : "?"} <span aria-hidden="true">×</span><span className="gk-sr"> et </span> {b ? <Link href={`/membres/${b.id}`}>{b.name}</Link> : "?"}</>}
        </h3>
        <p className="lk-acard-count">{reasons.length} point{reasons.length > 1 ? "s" : ""} commun{reasons.length > 1 ? "s" : ""}</p>
        <ReasonList reasons={reasons} />
      </div>
    </li>
  );
}

/** Portrait vertical d'un membre (portrait anime ou réel selon la préférence, l'autre en médaillon). */
export function LinkPortrait({ m, priority = false }: { m: LinkMember; priority?: boolean }) {
  const face = useFace();
  const { pic, isReal } = mainFace(face, m.anime, m.real);
  const inset = insetFace(face, isReal, m.real);
  return (
    <span className={`lk-portrait${inset ? " gk-face-host" : ""}`}>
      {pic ? <img src={pic.src} alt="" loading={priority ? "eager" : "lazy"} decoding="async" style={{ objectPosition: pic.pos }} /> : <b aria-hidden="true">{m.name.slice(0, 1)}</b>}
      {inset && <span className="gk-face-inset" aria-hidden="true"><img src={inset.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: inset.pos }} /></span>}
    </span>
  );
}

/**
 * Carte d'un personnage d'un univers : portrait, nom du personnage, membre qui l'incarne, grade,
 * et, vue depuis une fiche, les raisons communes avec ce membre. Toute la carte mène à la fiche.
 */
export function CharacterCard({ m, reasons, index = 0 }: { m: LinkMember; reasons?: Reason[]; index?: number }) {
  // La raison « même univers » est déjà dite par le bloc : on garde les autres, sinon la saga.
  const extra = (reasons ?? []).filter((r) => r.kind !== "univers");
  return (
    <li className="lk-char" style={{ "--acc": m.accent, "--i": index } as CSSProperties}>
      <Link href={`/membres/${m.id}`} className="lk-char-link">
        <LinkPortrait m={m} />
        <span className="lk-char-body">
          <span className="lk-char-name">{m.character ?? m.name}</span>
          {m.character && <span className="lk-char-by">par <b>{m.name}</b></span>}
          <span className="lk-char-rank"><i aria-hidden="true" />{m.rank}<small>{rankRomaji[m.rank as keyof typeof rankRomaji] ?? ""}</small></span>
        </span>
      </Link>
      {reasons && (
        extra.length
          ? <ReasonList reasons={extra} />
          : <p className="lk-char-same">Même univers, aucun autre point commun relevé pour l&apos;instant.</p>
      )}
    </li>
  );
}

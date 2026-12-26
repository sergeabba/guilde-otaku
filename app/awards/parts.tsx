/* eslint-disable @next/next/no-img-element */
// Pièces visuelles des Awards, partagées par la page publique, le studio et le mode cérémonie.
// Aucune image propriétaire. Le symbole des Awards (sceau à rayons) est dans identity.tsx.
import type { CSSProperties } from "react";
import { insetFace, mainFace, type Face } from "../../lib/face";
import type { NomineeKind } from "../../lib/awards/types";

export interface FaceData { id: number; name: string; accent: string; anime: string | null; real: string | null; animePos: string; realPos: string; animeZoom: number; realZoom: number }

export const NOMINEE_KIND_LABEL: Record<NomineeKind, string> = {
  member: "Membre", duo: "Duo", group: "Groupe", team: "Équipe", anime: "Anime", manga: "Manga", game: "Jeu vidéo",
  music: "Musique", event: "Événement", creation: "Création", custom: "Nommé",
};

export function FaceImg({ m, face, className = "" }: { m: FaceData | undefined; face: Face; className?: string }) {
  const { pic: src, isReal: real } = m ? mainFace(face, m.anime, m.real) : { pic: null, isReal: false };
  const pos = m ? (real ? m.realPos : m.animePos) : "50% 20%";
  const z = m ? (real ? m.realZoom : m.animeZoom) : 1;
  const style: CSSProperties = { objectPosition: pos, ...(z > 1 ? { transform: `scale(${z})`, transformOrigin: pos } : {}) };
  const inset = m ? insetFace(face, real, m.real) : null;
  return (
    <span className={`aw-face gk-face-host ${className}`} style={{ "--acc": m?.accent ?? "#c9a84c" } as CSSProperties}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" style={style} /> : <b aria-hidden="true">{m?.name.slice(0, 1) ?? "?"}</b>}
      {inset && m && <span className="gk-face-inset" aria-hidden="true"><img src={inset} alt="" loading="lazy" decoding="async" style={{ objectPosition: m.realPos }} /></span>}
    </span>
  );
}

/**
 * Visuel d'un nommé : portrait pour un membre, portraits côte à côte pour un duo ou un groupe,
 * image fournie pour une œuvre, sinon une plaque typographique (jamais une image inventée).
 */
export function NomineeArt({ kind, memberIds, title, imageUrl, faces, face }: { kind: NomineeKind; memberIds: number[]; title: string; imageUrl: string | null; faces: Map<number, FaceData>; face: Face }) {
  const ms = memberIds.map((id) => faces.get(id)).filter((m): m is FaceData => !!m);
  if (ms.length > 1) {
    const shown = ms.slice(0, 4);
    return (
      <span className={`aw-art aw-art-multi n${shown.length}`}>
        {shown.map((m) => <FaceImg key={m.id} m={m} face={face} />)}
        {ms.length > 4 && <i className="aw-art-more">+{ms.length - 4}</i>}
      </span>
    );
  }
  if (ms.length === 1) return <span className="aw-art"><FaceImg m={ms[0]} face={face} /></span>;
  if (imageUrl) return <span className="aw-art aw-art-img"><img src={imageUrl} alt="" loading="lazy" decoding="async" /></span>;
  return (
    <span className="aw-art aw-art-type" aria-hidden="true">
      <i>{NOMINEE_KIND_LABEL[kind]}</i>
      <b>{title.slice(0, 1)}</b>
    </span>
  );
}

/** Emblèmes de catégorie : traits simples, une seule couleur. */
export function Emblem({ name, className = "" }: { name: string; className?: string }) {
  const p: Record<string, React.ReactNode> = {
    couronne: <path d="M14 38 L10 16 L20 26 L26 12 L32 26 L42 16 L38 38 Z M14 42 H38" />,
    etoile: <polygon points="26,8 31,21 45,21 34,30 38,44 26,36 14,44 18,30 7,21 21,21" />,
    podium: <path d="M8 44 V30 H18 V44 M18 44 V20 H34 V44 M34 44 V34 H44 V44 M6 44 H46" />,
    duo: <path d="M18 22 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M34 22 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M6 44 C6 34 14 32 18 32 C22 32 26 34 26 38 C26 34 30 32 34 32 C38 32 46 34 46 44" />,
    ecran: <path d="M8 12 H44 V36 H8 Z M20 44 H32 M26 36 V44" />,
    micro: <path d="M20 8 H32 V28 H20 Z M14 24 C14 34 38 34 38 24 M26 33 V44 M18 44 H34" />,
    sceau: <path d="M26 6 L44 16 V36 L26 46 L8 36 V16 Z M18 26 L24 32 L35 20" />,
    plume: <path d="M40 8 C22 12 14 26 12 44 M12 44 L20 36 M40 8 C38 24 30 32 18 36" />,
    banniere: <path d="M14 46 V6 M14 8 H40 L34 17 L40 26 H14" />,
    eclair: <path d="M30 6 L12 29 H25 L21 46 L40 21 H27 Z" />,
    liens: <path d="M20 26 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 M32 26 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0" />,
    livre: <path d="M26 14 C20 10 13 10 6 12 V42 C13 40 20 40 26 44 C32 40 39 40 46 42 V12 C39 10 32 10 26 14 Z M26 14 V44" />,
    laurier: <path d="M24 44 C12 38 8 26 12 10 M28 44 C40 38 44 26 40 10 M12 14 Q6 13 6 8 Q11 8 12 14 Z M40 14 Q46 13 46 8 Q41 8 40 14 Z M10 22 Q4 23 3 18 Q8 17 10 22 Z M42 22 Q48 23 49 18 Q44 17 42 22 Z M11 30 Q5 32 4 28 Q9 27 11 30 Z M41 30 Q47 32 48 28 Q43 27 41 30 Z M15 37 Q10 42 9 39 Q13 35 15 37 Z M37 37 Q42 42 43 39 Q39 35 37 37 Z" />,
  };
  return (
    <svg className={`aw-emblem ${className}`} viewBox="0 0 52 52" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">{p[name] ?? p.etoile}</g>
    </svg>
  );
}
export const EMBLEMS = ["etoile", "couronne", "podium", "duo", "ecran", "micro", "sceau", "plume", "banniere", "eclair", "liens", "livre", "laurier"];

// Heure de Paris, comme le reste du site (sondages, calendrier).
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const fmtDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
export const dateTime = (iso: string | null) => (iso ? fmt.format(new Date(iso)) : null);
export const dateDay = (iso: string | null) => (iso ? fmtDay.format(new Date(iso)) : null);

/**
 * Podium : 2e et 3e places derrière le lauréat (rangs seulement, jamais de voix).
 * Partagé par la page publique (résultat publié) et la révélation de la cérémonie.
 */
export function PodiumList({ podium, nominees, faces, face, className = "" }: {
  podium: { place: number; nomineeIds: number[]; memberIds: number[]; label: string | null; coverUrl?: string | null; exAequo: boolean }[];
  nominees: { id: number; title: string; memberIds: number[]; imageUrl?: string | null }[];
  faces: Map<number, FaceData>; face: Face; className?: string;
}) {
  if (!podium.length) return null;
  return (
    <ol className={`aw-podium ${className}`}
        aria-label={podium.some(p => p.place > 3) ? "Classement complet" : "Podium"}>
      {podium.map((p) => {
        const ns = nominees.filter((n) => p.nomineeIds.includes(n.id));
        const ids = [...new Set([...ns.flatMap((n) => n.memberIds), ...p.memberIds])];
        const name = ns.length ? ns.map((n) => n.title).join(" et ") : (p.label ?? "");
        const cover = ns[0]?.imageUrl ?? p.coverUrl ?? null;
        return (
          <li key={p.place} data-place={p.place} style={{ "--p": p.place } as CSSProperties}>
            <span className="aw-podium-rank" aria-hidden="true">{p.place}</span>
            <span className="aw-podium-faces">{ids.length ? ids.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />) : cover ? <img src={cover} alt="" loading="lazy" /> : <b aria-hidden="true">{name.slice(0, 1) || "?"}</b>}</span>
            <span className="aw-podium-txt"><small>{p.place}e place{p.exAequo ? " ex aequo" : ""}</small><b>{name}</b></span>
          </li>
        );
      })}
    </ol>
  );
}

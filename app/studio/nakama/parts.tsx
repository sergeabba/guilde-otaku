"use client";
// Pièces communes des quatre directions NAKAMA CROSSOVER : rubriques et leurs couleurs,
// portraits (point focal et zoom de l'admin, jamais recadrés en dehors), détourage, bascule
// Anime / Réel, taille de nom calculée sur le mot le plus long (jamais coupé en plein mot).
import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { RankGlyph } from "../all-stars/kit";
import type { ASMember } from "../all-stars/data";

export type Face = "anime" | "real";
export type Dir = "a" | "b" | "c" | "d";
export type Screen = "home" | "roster" | "perso" | "carte" | "awards" | "hall";

export const SCREENS: { id: Screen; label: string }[] = [
  { id: "home", label: "Accueil" }, { id: "roster", label: "Annuaire" }, { id: "perso", label: "Personnage" },
  { id: "carte", label: "Carte" }, { id: "awards", label: "Awards" }, { id: "hall", label: "Hall of Fame" },
];
export const DIRS: { id: Dir; label: string; line: string }[] = [
  { id: "a", label: "Crossover Core", line: "Héroïque, coloré, équilibré" },
  { id: "b", label: "Arcade Burst", line: "Pop, autocollants, énergie" },
  { id: "c", label: "Anime Festival", line: "Lumineux, chaleureux, éditorial" },
  { id: "d", label: "Battle Network", line: "Technique, sportif, données" },
];

export { RUBRICS, ANNUAIRE, rubric, type Rubric } from "./rubrics";
import type { Rubric } from "./rubrics";

/** Texte lisible sur la couleur maîtresse (luminance relative WCAG). */
function onColor(hex: string, ink: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? ink : "#ffffff";
}
export const rubricVars = (r: Rubric): CSSProperties => ({ "--ron": onColor(r.c1, r.ink), "--r1": r.c1, "--r2": r.c2, "--r3": r.c3, "--rp": r.paper, "--ri": r.ink } as CSSProperties);

/** Toute source de portrait : membre complet ou entrée légère de l'annuaire. */
export interface PicSrc { name: string; rank: string; accent: string; anime: string | null; animePos: string; animeZoom?: number; real: string | null; realPos: string; realZoom?: number }

/** Portrait recadré avec le point focal et le zoom réglés dans l'admin. Repli : emblème du grade. */
export function Pic({ m, face, className = "", eager = false, style }: { m: PicSrc; face: Face; className?: string; eager?: boolean; style?: CSSProperties }) {
  const [broken, setBroken] = useState(false);
  const src = face === "real" ? m.real : m.anime;
  if (!src || broken) {
    return (
      <span className={`nc-pic is-none ${className}`} style={{ ...style, ["--g" as string]: m.accent }} data-missing={src ? "1" : undefined} role="img" aria-label={face === "real" && !m.real ? `${m.name}, pas de photo réelle` : `${m.name}, image indisponible`}>
        <RankGlyph rank={m.rank} />
        {face === "real" && !m.real && <small>Pas de photo réelle</small>}
      </span>
    );
  }
  const pos = face === "real" ? m.realPos : m.animePos;
  const z = (face === "real" ? m.realZoom : m.animeZoom) ?? 1;
  return (
    <span className={`nc-pic ${className}`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(true)}
        style={{ objectPosition: pos, ...(z > 1 ? { transform: `scale(${z})`, transformOrigin: pos } : null) }} />
    </span>
  );
}

/** Détourage (anime seulement) ; à défaut, le portrait. `flush` : coupé en haut par l'image d'origine. */
export function Cut({ m, face, className = "", eager = false }: { m: ASMember; face: Face; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (face === "real" || !m.cut || broken) return <Pic m={m} face={face} className={`${className} is-frame`} eager={eager} />;
  const flush = m.cut.box[1] <= 1;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`nc-cut ${flush ? "is-flush" : "is-whole"} ${className}`} src={m.cut.src} width={m.cut.w} height={m.cut.h} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(true)} />
  );
}
export const hasCut = (m: ASMember, face: Face) => face === "anime" && !!m.cut;

/** Taille de nom (en unités de conteneur) pilotée par le mot le plus long : un nom long
 *  rétrécit au lieu d'être coupé en plein mot. */
export function nameScale(name: string, max: number, min: number, k = 1) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 4);
  return Math.max(min, Math.min(max, (max * 7 * k) / Math.max(longest, 7)));
}

export function Glyph({ rank, className = "" }: { rank: string; className?: string }) {
  return <RankGlyph rank={rank} className={`nc-glyph ${className}`} />;
}

/** Bascule Anime / Réel, liens réels (état dans l'URL, donc partageable). */
export function FaceSwitch({ face, href, className = "" }: { face: Face; href: (f: Face) => string; className?: string }) {
  return (
    <div className={`nc-face ${className}`} role="group" aria-label="Portrait">
      <a href={href("anime")} aria-current={face === "anime" ? "true" : undefined} data-vt-own>Anime</a>
      <a href={href("real")} aria-current={face === "real" ? "true" : undefined} data-vt-own>Réel</a>
    </div>
  );
}

export const pad3 = (n: number) => String(n).padStart(3, "0");

export function statsOf(s: ASMember["stats"]) {
  return s ? ([["Force", s.force], ["Vitesse", s.vitesse], ["Technique", s.technique]] as const) : [];
}

/** Lettre de rang dérivée visiblement d'une statistique réelle (sur 100). */
export const tierOfStat = (v: number) => (v >= 90 ? "S" : v >= 75 ? "A" : v >= 60 ? "B" : v >= 40 ? "C" : "D");

/** Lien vers un autre écran du prototype en gardant direction, membre et face. */
export function protoHref(p: { d: Dir; s: Screen; m?: number; face?: Face }) {
  const q = new URLSearchParams({ d: p.d, s: p.s });
  if (p.m) q.set("m", String(p.m));
  if (p.face === "real") q.set("face", "real");
  return `/studio/nakama?${q}`;
}

/** Sélection en deux temps, par clé. Souris : le survol prévisualise, le clic ouvre. Clavier :
 *  le focus prévisualise, Entrée ouvre. Tactile : premier appui = sélection et aperçu, second
 *  appui (ou bouton « Ouvrir ») = ouverture. Un défilement ne produit pas de clic, donc ne
 *  sélectionne rien (Safari iOS compris : aucune logique sur touchmove). */
export function useTwoTap<K extends string | number>(initial: K) {
  const [cur, setCur] = useState<K>(initial);
  const touch = useRef(false);
  const bind = (k: K) => ({
    onPointerDown: (e: PointerEvent) => {
      touch.current = e.pointerType !== "mouse";
      (e.currentTarget as HTMLElement).toggleAttribute("data-vt-own", touch.current && cur !== k);
    },
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") setCur(k); },
    onFocus: () => { if (!touch.current) setCur(k); },
    onClick: (e: MouseEvent) => { if (touch.current && cur !== k) { e.preventDefault(); setCur(k); } },
    "aria-current": cur === k ? ("true" as const) : undefined,
  });
  return { cur, setCur, bind };
}

/** Lien d'ouverture d'un membre : écran Personnage du prototype s'il fait partie de la
 *  distribution, sinon sa vraie fiche. */
export const openHref = (dir: Dir, id: number, inCast: boolean, face: Face) => (inCast ? protoHref({ d: dir, s: "perso", m: id, face }) : `/membres/${id}`);

/** Nom affichable : un trait d'union ne doit jamais servir de point de coupure (Leyna-Chloé). */
export const nm = (name: string) => name.replace(/-/g, "-\u2060");

/** Phrase d'hôte d'une rubrique, sans répéter le prénom quand la raison le contient déjà. */
export const hostLine = (first: string, why: string) => (why.startsWith(first) ? why : `${first} · ${why.charAt(0).toLowerCase()}${why.slice(1)}`);

"use client";
// Pièces communes aux trois prototypes All Stars : portraits (détourage, portrait anime
// entier, photo réelle, absence d'image), emblème de grade et menu en deux temps.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type MouseEvent, type ReactNode } from "react";
import { RANK_GLYPHS } from "../../components/guilde/glyphs";
import type { ASMember } from "./data";

export type ShotKind = "cut" | "anime" | "real";

/** Portrait d'un membre. `cut` retombe sur le portrait entier quand le détourage manque ou a
 *  été écarté ; tout retombe sur l'emblème du grade quand l'image manque. */
export function Shot({ m, kind, className = "", style, eager = false }: { m: ASMember; kind: ShotKind; className?: string; style?: CSSProperties; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  const load = eager ? "eager" : "lazy";
  if (kind === "cut" && m.cut && !broken) {
    // Détourage coupé en haut par l'image d'origine (cheveux au bord) : collé au cadre,
    // jamais flottant avec un bord plat dans le vide.
    const flush = m.cut.box[1] <= 1 ? " as-shot--flush" : "";
    return <img className={`as-shot as-shot--cut${flush} ${className}`} src={m.cut.src} width={m.cut.w} height={m.cut.h} alt="" loading={load} decoding="async" style={style} onError={() => setBroken(true)} />;
  }
  const src = kind === "real" ? m.real : m.anime;
  if (!src || broken) {
    return (
      <span className={`as-shot as-shot--none ${className}`} data-missing={src ? "1" : undefined} style={{ ...style, ["--acc" as string]: m.accent }} role="img" aria-label={`${m.name}, image indisponible`}>
        <RankGlyph rank={m.rank} />
      </span>
    );
  }
  const pos = kind === "real" ? m.realPos : m.animePos;
  return <img className={`as-shot as-shot--${kind === "cut" ? "frame" : kind} ${className}`} src={src} alt="" loading={load} decoding="async" style={{ objectPosition: pos, ...style }} onError={() => setBroken(true)} />;
}

/** Couverture d'œuvre favorite, avec repli sur le titre si l'image distante échoue. */
export function Cover({ src, title, className = "" }: { src: string | null; title: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className={`as-cover ${className}`}>{title}</span>;
  return <img className={className} src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
}

export function RankGlyph({ rank, bg = "transparent", className = "" }: { rank: string; bg?: string; className?: string }) {
  return (
    <svg className={`as-glyph ${className}`} viewBox="22 22 56 56" aria-hidden="true" style={{ ["--sc-bg" as string]: bg }} fill="currentColor">
      {RANK_GLYPHS[rank]}
    </svg>
  );
}

/** Menu en deux temps. Souris : le survol prévisualise, le clic ouvre. Clavier : le focus
 *  prévisualise, Entrée ouvre. Tactile : le premier appui prévisualise, le second ouvre
 *  (ou le bouton explicite du panneau). Un défilement ne déclenche jamais de clic, donc
 *  ne sélectionne rien. */
export function useTwoStep(initial = 0) {
  const [cur, setCur] = useState(initial);
  const touch = useRef(false);
  const bind = (i: number) => ({
    onPointerDown: (e: PointerEvent) => {
      touch.current = e.pointerType !== "mouse";
      // Les transitions de page du site interceptent les clics en phase de capture
      // (RouteTransitions) : un appui qui ne doit que prévisualiser leur est soustrait.
      (e.currentTarget as HTMLElement).toggleAttribute("data-vt-own", touch.current && cur !== i);
    },
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") setCur(i); },
    onFocus: () => { if (!touch.current) setCur(i); },
    onClick: (e: MouseEvent) => { if (touch.current && cur !== i) { e.preventDefault(); setCur(i); } },
    "aria-current": cur === i ? ("true" as const) : undefined,
  });
  return { cur, setCur, bind };
}

export const pad3 = (n: number) => String(n).padStart(3, "0");
export const pad2 = (n: number) => String(n).padStart(2, "0");

/** Affiche une composition de taille fixe (carte 1080 x 1350) réduite à la largeur dispo. */
export function FitBox({ w, h, children, max = 440 }: { w: number; h: number; children: ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(max / w);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setK(Math.min(max, e.contentRect.width) / w));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, max]);
  return (
    <div ref={ref} className="as-fit">
      <div style={{ width: w * k, height: h * k, overflow: "hidden", margin: "0 auto" }}>
        <div style={{ width: w, height: h, transform: `scale(${k})`, transformOrigin: "0 0" }}>{children}</div>
      </div>
    </div>
  );
}

/** Nom en deux lignes au plus : coupe au mot le plus proche du milieu. */
export function twoLines(name: string): [string, string | null] {
  const w = name.replace(/\s*\(.*?\)\s*/g, " ").trim().split(/\s+/);
  if (w.length < 2) return [w[0], null];
  let best = 1, diff = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length);
    if (d < diff) { diff = d; best = i; }
  }
  return [w.slice(0, best).join(" "), w.slice(best).join(" ")];
}

/** Statistiques réelles (force, vitesse, technique) sous forme de liste. */
export function statList(m: ASMember) {
  return m.stats ? ([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as const) : [];
}

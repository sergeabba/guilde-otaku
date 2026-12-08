"use client";
// ALL STARS D.3 : identité des grades. Chaque grade a sa matière (lib/guilde-materials), son
// motif, sa lumière et son édition de carte. La rosace et l'arche restent des éléments du
// langage, pas la réponse à tout : le décor d'un grade vient de son motif propre.
import { useMemo, useState, type CSSProperties } from "react";
import type { ASMember } from "../data";
import { RankGlyph } from "../kit";
import { flushOf, heroName } from "../d2/parts";

export type Face = "anime" | "real";
export type CardFace = "anime" | "real" | "both";
export type MotifKind = "feuille" | "damas" | "hachures" | "constellation" | "kintsugi" | "seigaiha" | "aube" | "niveaux" | "brume" | "grain";
export type Edition = "signature" | "prestige" | "premium" | "standard";

export interface Look {
  motif: MotifKind;
  edition: Edition;
  /** Sol de la scène (sombre), lumière principale, papier et encre de la carte. */
  ground: string; light: string; paper: string; ink: string;
  /** Papier sombre : texte clair sur la carte. */
  darkPaper: boolean;
}

const LOOKS: Record<string, Look> = {
  fondateur: { motif: "feuille", edition: "signature", ground: "#170f04", light: "#ffe3a1", paper: "#fbf3df", ink: "#2a1d08", darkPaper: false },
  monarque: { motif: "damas", edition: "prestige", ground: "#0c0908", light: "#f2d07a", paper: "#0f0c0a", ink: "#f3e6c4", darkPaper: true },
  "ex-monarque": { motif: "hachures", edition: "prestige", ground: "#160d07", light: "#f2a868", paper: "#1b120c", ink: "#f1dcc4", darkPaper: true },
  celeste: { motif: "constellation", edition: "premium", ground: "#090b1c", light: "#d3dbff", paper: "#0f1229", ink: "#eef0ff", darkPaper: true },
  revenant: { motif: "kintsugi", edition: "premium", ground: "#0b0710", light: "#cbb0ff", paper: "#120c18", ink: "#efe6ff", darkPaper: true },
  "new-g": { motif: "seigaiha", edition: "standard", ground: "#1a0711", light: "#ffb6d0", paper: "#fff4f6", ink: "#3a0f22", darkPaper: false },
  espoirs: { motif: "aube", edition: "standard", ground: "#061027", light: "#a9c8ff", paper: "#f6f9ff", ink: "#0d2350", darkPaper: false },
  briscard: { motif: "niveaux", edition: "standard", ground: "#041719", light: "#8fe3d6", paper: "#f2ece0", ink: "#0c3431", darkPaper: false },
  fantome: { motif: "brume", edition: "standard", ground: "#0f1216", light: "#e3e9f0", paper: "#eceff2", ink: "#252c35", darkPaper: false },
  mage: { motif: "grain", edition: "standard", ground: "#111015", light: "#ece6da", paper: "#fbf7ee", ink: "#1d1914", darkPaper: false },
};

export const lookOf = (m: ASMember): Look => LOOKS[m.world] ?? LOOKS.mage;

/** Nom de l'édition : la matière réelle du grade, et la signature pour le Fondateur. */
export const editionLabel = (m: ASMember) => (lookOf(m).edition === "signature" ? `Édition signature · ${m.material}` : `Édition ${m.material.toLowerCase()}`);

/** Variables CSS du grade : matière (métal clair et sombre), couleur, sol, lumière, papier. */
export function lookVars(m: ASMember): CSSProperties {
  const l = lookOf(m);
  return {
    "--acc": m.accent, "--m1": m.mat.fr1, "--m2": m.mat.fr2, "--liner": m.mat.liner ?? m.mat.fr2,
    "--ground": l.ground, "--light": l.light, "--paper": l.paper, "--cink": l.ink,
  } as CSSProperties;
}

/* ───────── Motifs ───────── */

/** Générateur pseudo-aléatoire stable (même membre, même motif). */
function rng(seed: number) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function contour(cx: number, cy: number, r: number, a: number, ph: number, k: number) {
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    const rr = r + a * Math.sin(3 * t + ph) + a * 0.6 * Math.sin(5 * t + ph * 1.7 + k);
    d += `${i ? "L" : "M"}${(cx + rr * Math.cos(t)).toFixed(1)} ${(cy + rr * Math.sin(t) * 0.82).toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Motif du grade, en traits fins de la couleur courante. Viewbox 1000 x 1000, recadré. */
export function Motif({ m, kind, className = "", seed }: { m?: ASMember; kind?: MotifKind; className?: string; seed?: number }) {
  const k = kind ?? (m ? lookOf(m).motif : "grain");
  const sd = seed ?? m?.id ?? 7;
  const uid = `mo-${k}-${sd}`;
  const body = useMemo(() => {
    const r = rng(sd);
    switch (k) {
      case "constellation": {
        const pts = Array.from({ length: 70 }, () => [r() * 1000, r() * 1000, 0.6 + r() * 2.4] as const);
        const links = pts.slice(0, 14).map((p, i) => [p, pts[(i * 3 + 5) % 14]] as const);
        return (
          <g>
            {links.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth="0.8" opacity=".45" />)}
            {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={p[2]} fill="currentColor" stroke="none" opacity={0.4 + (p[2] / 3) * 0.6} />)}
            {[0, 1, 2].map((i) => <circle key={`o${i}`} cx="500" cy="500" r={300 + i * 120} strokeWidth="0.6" opacity=".25" strokeDasharray="2 10" />)}
          </g>
        );
      }
      case "kintsugi": {
        const cracks: string[] = [];
        for (let c = 0; c < 7; c++) {
          let x = r() * 1000, y = r() < 0.5 ? 0 : r() * 1000, a = r() * Math.PI * 2;
          let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
          for (let i = 0; i < 16; i++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 60; y += Math.sin(a) * 60; d += ` L${x.toFixed(0)} ${y.toFixed(0)}`; }
          cracks.push(d);
        }
        return <g>{cracks.map((d, i) => <path key={i} d={d} strokeWidth={i % 3 ? 1.6 : 3.2} strokeLinejoin="round" opacity=".85" />)}</g>;
      }
      case "niveaux": {
        const cs = [[260 + r() * 120, 300 + r() * 120], [700 + r() * 120, 640 + r() * 120]];
        return <g>{cs.flatMap(([cx, cy], j) => Array.from({ length: 11 }, (_, i) => <path key={`${j}-${i}`} d={contour(cx, cy, 30 + i * 42, 6 + i * 2.2, j * 2 + i * 0.3, j)} strokeWidth={i % 4 === 3 ? 1.6 : 0.8} opacity={i % 4 === 3 ? 0.7 : 0.4} />))}</g>;
      }
      case "aube":
        return (
          <g>
            {Array.from({ length: 18 }, (_, i) => { const y = 1000 - Math.pow(i / 17, 1.7) * 640; return <line key={i} x1="0" x2="1000" y1={y} y2={y} strokeWidth="0.9" opacity={0.55 - i * 0.02} />; })}
            {[0, 1, 2, 3].map((i) => <circle key={`s${i}`} cx="500" cy="1000" r={150 + i * 56} strokeWidth={i ? 0.8 : 1.6} opacity={0.6 - i * 0.12} />)}
          </g>
        );
      case "brume":
        return (
          <g filter={`url(#${uid}-blur)`} fill="currentColor" stroke="none">
            {Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx={r() * 1000} cy={300 + r() * 700} rx={180 + r() * 220} ry={50 + r() * 60} opacity={0.1 + r() * 0.12} />)}
          </g>
        );
      default:
        return <rect width="1000" height="1000" fill={`url(#${uid})`} stroke="none" />;
    }
  }, [k, sd, uid]);
  return (
    <svg className={`d3-motif is-${k} ${className}`} viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <filter id={`${uid}-blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="28" /></filter>
        {k === "feuille" && (
          <pattern id={uid} width="120" height="120" patternUnits="userSpaceOnUse">
            <rect x="2" y="2" width="58" height="58" fill="currentColor" opacity=".10" />
            <rect x="62" y="6" width="56" height="54" fill="currentColor" opacity=".16" />
            <rect x="4" y="62" width="54" height="56" fill="currentColor" opacity=".13" />
            <rect x="60" y="60" width="58" height="58" fill="currentColor" opacity=".07" />
            <path d="M10 30 L24 34 L30 48 M70 90 L82 84 L96 92 L104 88" fill="none" stroke="currentColor" strokeWidth=".7" opacity=".45" />
          </pattern>
        )}
        {k === "damas" && (
          <pattern id={uid} width="96" height="132" patternUnits="userSpaceOnUse">
            {[[48, 0], [0, 66], [96, 66], [48, 132]].map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`} fill="none" stroke="currentColor" strokeWidth="1">
                <path d="M0 -40 C22 -18 22 0 0 26 C-22 0 -22 -18 0 -40Z" fill="currentColor" fillOpacity=".07" />
                <path d="M0 -24 C10 -12 10 -2 0 10 C-10 -2 -10 -12 0 -24Z" />
                <path d="M-30 30 C-14 22 -6 30 0 40 C6 30 14 22 30 30" />
                <circle cx="0" cy="-48" r="3" fill="currentColor" />
              </g>
            ))}
          </pattern>
        )}
        {k === "hachures" && (
          <pattern id={uid} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
            <line x1="0" y1="0" x2="0" y2="14" stroke="currentColor" strokeWidth="1" opacity=".55" />
            <line x1="7" y1="0" x2="7" y2="14" stroke="currentColor" strokeWidth=".5" opacity=".3" />
          </pattern>
        )}
        {k === "seigaiha" && (
          <pattern id={uid} width="80" height="40" patternUnits="userSpaceOnUse">
            {[[0, 40], [80, 40], [40, 20], [0, 0], [80, 0]].map(([x, y], i) => (
              <g key={i} fill="none" stroke="currentColor">
                {[38, 28, 18, 8].map((rr, j) => <circle key={j} cx={x} cy={y} r={rr} strokeWidth={j ? 0.8 : 1.4} fill={j === 0 ? "var(--d3-seig, transparent)" : "none"} />)}
              </g>
            ))}
          </pattern>
        )}
        {k === "grain" && (
          <pattern id={uid} width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="3" r=".8" fill="currentColor" opacity=".4" />
            <circle cx="6.5" cy="7" r=".6" fill="currentColor" opacity=".3" />
          </pattern>
        )}
      </defs>
      <g fill="none" stroke="currentColor">{body}</g>
    </svg>
  );
}

/* ───────── Portraits ───────── */

/** Portrait recadré comme dans l'admin : point focal (object-position) et zoom autour de ce
 *  point. Le parent coupe ce qui dépasse. Repli sur l'emblème si l'image manque ; un portrait
 *  enregistré mais non chargé porte data-missing (carte non exportable). */
export function Photo({ m, kind, className = "", eager = false }: { m: ASMember; kind: Face; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  const src = kind === "real" ? m.real : m.anime;
  if (!src || broken) {
    return (
      <span className={`d3-photo is-none ${className}`} data-missing={src ? "1" : undefined} role="img" aria-label={`${m.name}, image indisponible`}>
        <RankGlyph rank={m.rank} />
      </span>
    );
  }
  const pos = kind === "real" ? m.realPos : m.animePos;
  const z = kind === "real" ? m.realZoom : m.animeZoom;
  return (
    <span className={`d3-photo ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(true)}
        style={{ objectPosition: pos, ...(z > 1 ? { transform: `scale(${z})`, transformOrigin: pos } : null) }} />
    </span>
  );
}

/** Détourage, entier (en pied) ou coupé en haut par l'image d'origine (collé au bord). */
export function Cutout({ m, className = "", eager = false }: { m: ASMember; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!m.cut || broken) return <Photo m={m} kind="anime" className={className} eager={eager} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`d3-cut${flushOf(m) ? " is-flush" : " is-whole"} ${className}`} src={m.cut.src} width={m.cut.w} height={m.cut.h} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(true)} />;
}

/** Ressource disponible pour une face : détourage entier, buste détouré, portrait, photo. */
export function resourceOf(m: ASMember, face: Face): "whole" | "bust" | "art" | "photo" | "none" {
  if (face === "real") return m.real ? "photo" : m.anime ? "art" : "none";
  if (m.cut) return flushOf(m) ? "bust" : "whole";
  return m.anime ? "art" : m.real ? "photo" : "none";
}

/** Le personnage, composé selon ce qui existe vraiment :
 *  - détourage entier : en pied, posé sur la lumière du grade, sans cadre ;
 *  - buste détouré ou portrait anime : planche d'illustration à pans coupés, image à fond perdu ;
 *  - photo réelle : tirage photographique bordé, légendé. */
export function Figure({ m, face, className = "", eager = false, caption }: { m: ASMember; face: Face; className?: string; eager?: boolean; caption?: string }) {
  const res = resourceOf(m, face);
  if (res === "whole") {
    return (
      <div className={`d3-fig is-whole ${className}`}>
        <span className="d3-fig__halo" aria-hidden="true" />
        <Cutout m={m} eager={eager} />
        <span className="d3-fig__floor" aria-hidden="true" />
      </div>
    );
  }
  if (res === "photo") {
    return (
      <figure className={`d3-fig is-photo ${className}`}>
        <Photo m={m} kind="real" eager={eager} />
        <figcaption>{caption ?? `${heroName(m)}, en vrai`}</figcaption>
      </figure>
    );
  }
  return (
    <div className={`d3-fig is-plate ${className}`}>
      <span className="d3-fig__bg" aria-hidden="true"><Motif m={m} /></span>
      {res === "bust" ? <Cutout m={m} eager={eager} /> : <Photo m={m} kind="anime" eager={eager} />}
      <svg className="d3-fig__frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <polygon points="7,0 100,0 100,93 93,100 0,100 0,7" vectorEffect="non-scaling-stroke" />
        <polygon points="7.6,1.2 98.8,1.2 98.8,92.4 92.4,98.8 1.2,98.8 1.2,7.6" vectorEffect="non-scaling-stroke" className="is-in" />
      </svg>
    </div>
  );
}

/** Le nom en une seule identité typographique : une seule couleur, coupé par le navigateur
 *  (équilibré), taille réglée sur sa longueur. Jamais prénom et nom séparés arbitrairement. */
export function Name({ m, as: Tag = "h1", className = "", max = 120, min = 44, k = 14 }: { m: ASMember; as?: "h1" | "h2" | "p"; className?: string; max?: number; min?: number; k?: number }) {
  const n = heroName(m);
  const longest = Math.max(...n.split(/\s+/).map((w) => w.length));
  const size = Math.max(min, Math.min(max, Math.round((k * 60) / Math.max(6, longest))));
  return <Tag className={`d3-name ${className}`} style={{ "--fs": `${size}px`, "--len": Math.max(6, ...n.split(/[\s-]+/).map((w) => w.length + (n.includes(`${w}-`) ? 1 : 0))) } as CSSProperties}>{n}</Tag>;
}

export function GradeMark({ m, className = "" }: { m: ASMember; className?: string }) {
  return (
    <p className={`d3-grade ${className}`}>
      <span className={`d3-grade__seal tex-${m.mat.tex}`}><RankGlyph rank={m.rank} /></span>
      <span><b>{m.rank}</b><i>{m.romaji} · {editionLabel(m)}</i></span>
    </p>
  );
}

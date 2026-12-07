// Les trois marques d'un membre, toujours distinctes :
// 1. le logo de l'œuvre d'origine de son personnage (lib/series-logo, données d'avant la refonte) ;
// 2. le logo de l'anime associé à son grade (app/config/ranks.ts, rankLogos) ;
// 3. l'emblème original de son grade dans la Guilde (glyphe dessiné pour elle).
// Sans état : utilisable côté serveur comme côté client.
import { rankLogos, type Rank } from "../../config/ranks";
import { RANK_GLYPHS } from "../guilde/glyphs";
import { optimizedSrc } from "../../../lib/img";
import "./insignes.css";

export type Origin = { title: string; src: string; w: number; h: number } | null;

/** Logo de l'œuvre d'origine. `plate` : cartouche encre (fonds clairs, logos blancs). */
export function OriginLogo({ origin, label = "Personnage tiré de", plate = false, className = "" }: { origin: Origin; label?: string | null; plate?: boolean; className?: string }) {
  if (!origin) return null;
  return (
    <span className={`ins-origin${plate ? " is-plate" : ""}${className ? ` ${className}` : ""}`}>
      {label && <small>{label}</small>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={origin.src} width={origin.w} height={origin.h} alt={origin.title} title={origin.title} decoding="async" />
    </span>
  );
}

/** Logo de l'anime associé au grade. */
export function RankAnimeLogo({ rank, className = "" }: { rank: string; className?: string }) {
  const src = rankLogos[rank as Rank];
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`ins-rank-logo${className ? ` ${className}` : ""}`} src={optimizedSrc(src, 256)} alt={`Anime associé au grade ${rank}`} title={`Anime associé au grade ${rank}`} width={96} height={40} decoding="async" />;
}

/** Emblème original du grade (glyphe de la Guilde dans un médaillon). */
export function RankEmblem({ rank, className = "" }: { rank: string; className?: string }) {
  const g = RANK_GLYPHS[rank];
  if (!g) return null;
  return (
    <span className={`ins-emblem${className ? ` ${className}` : ""}`} role="img" aria-label={`Emblème du grade ${rank}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g fill="currentColor">{g}</g></svg>
    </span>
  );
}

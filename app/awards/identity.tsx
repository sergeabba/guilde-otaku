// Identité des Guilde Otaku Awards : sceau à rayons (symbole des Awards) et logotype.
// Le sceau remplace l'ancien trophée générique ; il prend la couleur de l'édition et ne passe
// à l'or que pour le Ballon d'Or.
import type { CSSProperties } from "react";
import { sealColors, sealRays } from "../../lib/awards/seal";

const RAYS = sealRays();

export function AwardsSeal({ accent = "#d7332b", year, metal = "ivory", ring = true, className = "", title, spin = false }: {
  accent?: string; year?: number | null; metal?: "ivory" | "gold"; ring?: boolean; className?: string; title?: string; spin?: boolean;
}) {
  const c = sealColors(accent, metal);
  const ringId = `aw-ring-${metal}-${year ?? "x"}`;
  return (
    <svg
      className={`aw-seal${spin ? " is-spin" : ""} ${className}`}
      viewBox="0 0 208 208"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ "--seal-acc": accent } as CSSProperties}
    >
      <g className="aw-seal-shadow" transform="translate(6 6)" fill={c.ink}>
        {RAYS.map((r, i) => <polygon key={i} points={r.outline} />)}
        <circle cx="100" cy="100" r="52" />
      </g>
      <g className="aw-seal-rays">
        {RAYS.map((r, i) => (
          <g key={i}>
            <polygon points={r.light} fill={c.light} />
            <polygon points={r.dark} fill={c.dark} />
            <polygon points={r.outline} fill="none" stroke={c.ink} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <circle cx="100" cy="100" r="52" fill={accent} stroke={c.ink} strokeWidth="3" />
      <circle cx="100" cy="100" r="45" fill={c.band} />
      {ring && (
        <>
          <defs><path id={ringId} d="M100,100 m-41,0 a41,41 0 1,1 82,0 a41,41 0 1,1 -82,0" /></defs>
          <text className="aw-seal-ring" fill={c.light} fontSize="7.4" letterSpacing="2.2">
            <textPath href={`#${ringId}`} startOffset="0">GUILDE OTAKU AWARDS · {year ?? "HYOSHO"} · GUILDE OTAKU AWARDS · {year ?? "HYOSHO"} ·</textPath>
          </text>
        </>
      )}
      <circle cx="100" cy="100" r="37" fill={accent} stroke={c.ink} strokeWidth="2.5" />
      <text className="aw-seal-mono" x="100" y="111" textAnchor="middle" fontSize="31" fill={c.ink} dx="2" dy="2">GO</text>
      <text className="aw-seal-mono" x="100" y="111" textAnchor="middle" fontSize="31" fill={c.light}>GO</text>
    </svg>
  );
}

/** Logotype : « Guilde Otaku » en capitales condensées, « Awards » en titrage, l'année détourée. */
export function AwardsLogo({ year, as: Tag = "h1", id }: { year?: number | null; as?: "h1" | "h2" | "p"; id?: string }) {
  return (
    <Tag className="aw-logo" id={id}>
      <span className="aw-logo-top">Guilde Otaku</span>
      <span className="aw-logo-main">Awards</span>
      {year ? <span className="aw-logo-year">{year}</span> : null}
    </Tag>
  );
}

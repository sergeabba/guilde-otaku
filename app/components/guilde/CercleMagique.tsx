// Cercle magique de la Guilde (dessin original, aucune reprise d'œuvre existante) :
// couronne graduée, anneau de signes géométriques (traits, triangles, points — jamais des
// lettres ou des kanji), polygone étoilé dont le nombre de branches dépend du grade, cœur.
// Signature « magie » du site : sous les personnages, aux moments de cérémonie. Rendu serveur.
const TAU = Math.PI * 2;
const r2 = (n: number) => Math.round(n * 100) / 100;

function star(points: number, R: number, step: number) {
  const pts: string[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i * step * TAU) / points - Math.PI / 2;
    pts.push(`${r2(50 + R * Math.cos(a))},${r2(50 + R * Math.sin(a))}`);
  }
  return pts.join(" ");
}

export default function CercleMagique({ points = 6, seed = 0, className = "", title }: { points?: number; seed?: number; className?: string; title?: string }) {
  const step = points % 2 === 0 ? (points === 6 ? 2 : 3) : 2;
  const glyphs = 24 + (seed % 3) * 4;
  return (
    <svg className={`cm ${className}`} viewBox="0 0 100 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <circle cx="50" cy="50" r="48" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="44.5" strokeWidth=".5" />
        {/* Graduations de la couronne. */}
        {Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * TAU; const l = i % 6 === 0 ? 3.2 : 1.4; return <line key={i} x1={r2(50 + 44.5 * Math.cos(a))} y1={r2(50 + 44.5 * Math.sin(a))} x2={r2(50 + (44.5 - l) * Math.cos(a))} y2={r2(50 + (44.5 - l) * Math.sin(a))} strokeWidth=".5" />; })}
        <g className="cm-runes">
          <circle cx="50" cy="50" r="38" strokeWidth=".7" />
          <circle cx="50" cy="50" r="31" strokeWidth=".7" />
          {/* Anneau de signes : alternance trait, triangle, double point, selon la graine. */}
          {Array.from({ length: glyphs }, (_, i) => {
            const a = (i / glyphs) * TAU, cx = 50 + 34.5 * Math.cos(a), cy = 50 + 34.5 * Math.sin(a), k = (i + seed) % 3, deg = r2((a * 180) / Math.PI + 90);
            return (
              <g key={i} transform={`translate(${r2(cx)} ${r2(cy)}) rotate(${deg})`} strokeWidth=".6">
                {k === 0 && <line x1="0" y1="-2.2" x2="0" y2="2.2" />}
                {k === 1 && <path d="M-1.6 1.4 L0 -1.8 L1.6 1.4 Z" />}
                {k === 2 && <><circle cx="-1" cy="0" r=".5" fill="currentColor" /><circle cx="1" cy="0" r=".5" fill="currentColor" /></>}
              </g>
            );
          })}
        </g>
        <polygon points={star(points, 30.5, step)} strokeWidth=".8" />
        <polygon points={star(points, 30.5, 1)} strokeWidth=".5" />
        <circle cx="50" cy="50" r="12" strokeWidth=".8" />
        <circle cx="50" cy="50" r="3" fill="currentColor" />
      </g>
    </svg>
  );
}

/** Nombre de branches selon le grade : plus le grade est haut, plus l'étoile est complexe. */
export const RANK_POINTS: Record<string, number> = {
  "Fondateur": 9, "Monarque": 8, "Ex Monarque": 8, "Ordre Céleste": 7, "New G dorée": 6,
  "Futurs Espoirs": 5, "Vieux Briscard": 6, "Fantôme": 5, "Revenant": 7,
};

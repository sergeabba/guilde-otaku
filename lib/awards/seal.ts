// Géométrie du sceau des Guilde Otaku Awards, partagée par la page (SVG React) et les affiches
// (SVG rendu côté serveur). Dessin original : une décoration à rayons, inspirée des médailles
// honorifiques japonaises (rayons alternés longs et courts, facettes claires et sombres), avec un
// disque central à la couleur de l'édition et le monogramme GO. Aucune image tierce.

export const SEAL_SIZE = 200;
const C = 100;

const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
};

export interface SealRay { outline: string; light: string; dark: string }

/** Seize rayons : huit longs aux points cardinaux et intermédiaires, huit courts entre eux. */
export function sealRays(): SealRay[] {
  const out: SealRay[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5 - 90;
    const long = i % 2 === 0;
    const tip = pt(long ? 97 : 80, a);
    const w = long ? 8.5 : 7;
    const l = pt(46, a - w), r = pt(46, a + w), mid = pt(42, a);
    out.push({ outline: `${tip} ${l} ${mid} ${r}`, light: `${tip} ${l} ${mid}`, dark: `${tip} ${mid} ${r}` });
  }
  return out;
}

export interface SealColors { accent: string; ink: string; light: string; dark: string; band: string }

/** Métal des rayons : ivoire par défaut, or réservé au Ballon d'Or. */
export function sealColors(accent: string, metal: "ivory" | "gold" = "ivory"): SealColors {
  return metal === "gold"
    ? { accent, ink: "#0d0c10", light: "#f1d27a", dark: "#b08a2e", band: "#0d0c10" }
    : { accent, ink: "#0d0c10", light: "#f4efe4", dark: "#c9bfa9", band: "#0d0c10" };
}

/** SVG autonome du sceau (sans texte, pour les affiches : le monogramme est posé par-dessus). */
export function sealSvg(colors: SealColors, shadow = true): string {
  const rays = sealRays();
  const g = (dx: number, fill: string, stroke = "none") =>
    rays.map((r) => `<polygon points="${r.outline}" transform="translate(${dx} ${dx})" fill="${fill}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SEAL_SIZE + 8} ${SEAL_SIZE + 8}">`
    + (shadow ? g(6, colors.ink) + `<circle cx="${C + 6}" cy="${C + 6}" r="52" fill="${colors.ink}"/>` : "")
    + rays.map((r) => `<polygon points="${r.light}" fill="${colors.light}"/><polygon points="${r.dark}" fill="${colors.dark}"/><polygon points="${r.outline}" fill="none" stroke="${colors.ink}" stroke-width="2.5" stroke-linejoin="round"/>`).join("")
    + `<circle cx="${C}" cy="${C}" r="52" fill="${colors.accent}" stroke="${colors.ink}" stroke-width="3"/>`
    + `<circle cx="${C}" cy="${C}" r="45" fill="${colors.band}"/>`
    + `<circle cx="${C}" cy="${C}" r="37" fill="${colors.accent}" stroke="${colors.ink}" stroke-width="2.5"/>`
    + `</svg>`;
}

/**
 * Identité de chaque édition (couleur et nom de couleur traditionnelle en rōmaji). Utilisée par
 * les volumes du Hall of Fame et, à défaut d'accent saisi dans l'admin, par l'édition elle-même.
 * Le doré n'est pas une couleur d'édition : il reste réservé au Ballon d'Or.
 */
const EDITION_INKS: { color: string; name: string }[] = [
  { color: "#2f8f83", name: "Seiji-iro" },   // céladon
  { color: "#3d5ccc", name: "Ai-iro" },      // indigo
  { color: "#d7332b", name: "Shu-iro" },     // vermillon
  { color: "#7a4fa3", name: "Murasaki" },    // violet
  { color: "#c2602f", name: "Kaki-iro" },    // kaki
  { color: "#2d7d46", name: "Tokiwa-iro" },  // vert persistant
];
export const HORS_SERIE_INK = { color: "#5d5866", name: "Nibi-iro" }; // gris d'encre

export function editionInk(year: number | null): { color: string; name: string } {
  if (year == null) return HORS_SERIE_INK;
  return EDITION_INKS[(((year - 2024) % EDITION_INKS.length) + EDITION_INKS.length) % EDITION_INKS.length];
}

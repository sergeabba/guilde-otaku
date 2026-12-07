// Matières des cartes de mage par grade : une seule source pour l'annuaire (classes CSS de
// app/styles/mage-card.css, qui reprennent ces teintes) et pour les visuels téléchargeables.

export const GRADE_SLUG: Record<string, string> = { Fondateur: "fondateur", Monarque: "monarque", "Ex Monarque": "ex-monarque", "Ordre Céleste": "celeste", "New G dorée": "new-g", "Futurs Espoirs": "espoirs", "Vieux Briscard": "briscard", "Fantôme": "fantome", Revenant: "revenant" };

/** Famille de tenue (classe t-*) : or, astre, brume ou mage. */
export function tierOf(rank: string): string {
  return ({ Fondateur: "or", Monarque: "or", "Ex Monarque": "or", "Ordre Céleste": "astre", Revenant: "astre", "Fantôme": "brume" } as Record<string, string>)[rank] ?? "mage";
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
/** Numéro de membre en chiffres romains (numéro gravé de la carte). */
export function roman(n: number): string {
  if (n >= 1 && n <= 21) return ROMAN[n - 1];
  let out = "", r = n;
  for (const [sym, v] of [["C", 100], ["XC", 90], ["L", 50], ["XL", 40], ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]] as const) while (r >= v) { out += sym; r -= v; }
  return out;
}

/** Motif du champ de l'arche, propre à chaque grade. */
export type FieldMotif = "rayons" | "damas" | "hachures" | "etoiles" | "irise" | "aube" | "niveaux" | "brume" | "aucun";

export interface Material {
  /** Clair et sombre du métal ou du cuir du cadre. */
  fr1: string; fr2: string;
  /** Papier du panneau intérieur. */
  paper: string;
  /** Liseré sous le cadre (velours du Monarque, filet d'or du Revenant). */
  liner?: string;
  field: FieldMotif;
  /** Nom de la matière, écrit en petit sur la carte. */
  label: string;
  /** Grain du cadre (or brossé, poussière d'étoiles, laque, émail cloisonné, cuir cousu, givre...). */
  tex: FrameTexture;
}

export type FrameTexture = "brosse" | "patine" | "etoiles" | "laque" | "email" | "cuir" | "givre" | "argent";

/** Grades de prestige : cadre double, coins ciselés. Les autres cartes restent sobres. */
export const PRESTIGE_RANKS = ["Fondateur", "Monarque", "Ex Monarque", "Ordre Céleste", "Revenant"];
export const isPrestige = (rank: string) => PRESTIGE_RANKS.includes(rank);

export const MATERIALS: Record<string, Material> = {
  fondateur: { fr1: "#fbe7a4", fr2: "#b8860b", paper: "#fffaf0", field: "rayons", label: "Feuille d'or", tex: "brosse" },
  monarque: { fr1: "#f3dc94", fr2: "#a7791d", paper: "#fff8ea", liner: "#7a0f1d", field: "damas", label: "Or et velours", tex: "brosse" },
  "ex-monarque": { fr1: "#e3a874", fr2: "#6e3f1c", paper: "#f5e8d2", field: "hachures", label: "Bronze patiné", tex: "patine" },
  celeste: { fr1: "#f1f3f8", fr2: "#7f86a0", paper: "#fff8ea", field: "etoiles", label: "Argent céleste", tex: "etoiles" },
  "new-g": { fr1: "#ffd3e3", fr2: "#b0466f", paper: "#fff8ea", field: "irise", label: "Laque et or rose", tex: "laque" },
  espoirs: { fr1: "#cfe1ff", fr2: "#2a56b8", paper: "#fbfdff", field: "aube", label: "Émail azur", tex: "email" },
  briscard: { fr1: "#4fb3a8", fr2: "#0b4f49", paper: "#f2ede2", field: "niveaux", label: "Cuir cousu", tex: "cuir" },
  fantome: { fr1: "#e7ebef", fr2: "#6b7686", paper: "#f0f1f2", field: "brume", label: "Étain givré", tex: "givre" },
  revenant: { fr1: "#a98be8", fr2: "#2a1747", paper: "#fff8ea", liner: "#e9c46a", field: "etoiles", label: "Obsidienne", tex: "etoiles" },
  mage: { fr1: "#e9e4da", fr2: "#8d877c", paper: "#fff8ea", field: "aucun", label: "Argent", tex: "argent" },
};

export const materialOf = (rank: string): Material => MATERIALS[GRADE_SLUG[rank] ?? "mage"] ?? MATERIALS.mage;

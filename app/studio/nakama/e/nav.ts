// Liens internes de la direction E (état dans l'URL, donc partageable).
export type EScreen = "home" | "perso" | "awards" | "hall";
export type EFace = "anime" | "real";

export const E_SCREENS: { id: EScreen; label: string }[] = [
  { id: "home", label: "Accueil" }, { id: "perso", label: "Personnage" }, { id: "awards", label: "Awards" }, { id: "hall", label: "Hall of Fame" },
];

export function eHref(p: { s: EScreen; m?: number; face?: EFace; v?: string | null; p?: number }) {
  const q = new URLSearchParams({ s: p.s });
  if (p.m) q.set("m", String(p.m));
  if (p.face === "real") q.set("face", "real");
  if (p.v) q.set("v", p.v);
  if (p.p) q.set("p", String(p.p));
  return `/studio/nakama/e?${q}`;
}

/** Encres d'impression propres à chaque chapitre (pas de fluo) : une couleur pleine par
 *  rubrique, comme les chapitres d'un artbook. */
export const INKS: Record<string, { bg: string; ink: string; on: string }> = {
  membres: { bg: "#2a3db5", ink: "#0d1440", on: "#fbf6ea" },
  awards: { bg: "#b5122b", ink: "#2a0710", on: "#fbf1e3" },
  fighters: { bg: "#e8641c", ink: "#2b0f03", on: "#1b0d05" },
  wanted: { bg: "#d9b77e", ink: "#2b1d0e", on: "#2b1d0e" },
  birthdays: { bg: "#ee8b98", ink: "#3d0f18", on: "#2f0a12" },
  bibliotheque: { bg: "#12806a", ink: "#032620", on: "#f2fbf6" },
  hall: { bg: "#4e2366", ink: "#1a0824", on: "#f6eefb" },
};

/** Couleur d'un volume du Hall of Fame : une par année, distinctes, puis cycle. */
export const VOLUME_INKS = ["#b5122b", "#2a3db5", "#12806a", "#c7861a", "#4e2366", "#0f6f8f"];

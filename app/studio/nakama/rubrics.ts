// Couleurs des rubriques NAKAMA (module partagé serveur et client).
import { NAV } from "../../config/nav";

/** Couleurs propres à chaque rubrique (brief NAKAMA), indépendantes des couleurs de grade.
 *  c1 = couleur maîtresse, c2 = seconde, c3 = accent, paper = fond clair associé, ink = encre. */
export interface Rubric { id: string; label: string; href: string; blurb: string; c1: string; c2: string; c3: string; paper: string; ink: string }
const PAL: Record<string, Omit<Rubric, "id" | "label" | "href" | "blurb">> = {
  membres: { c1: "#1f43d6", c2: "#19c6e6", c3: "#ffffff", paper: "#eef4ff", ink: "#0b1440" },
  teams: { c1: "#139a52", c2: "#14b8a6", c3: "#ff8a2a", paper: "#ecfbf4", ink: "#062b1c" },
  liens: { c1: "#9f8cff", c2: "#3b82f6", c3: "#ff7f6b", paper: "#f4f1ff", ink: "#1d1447" },
  awards: { c1: "#1d3fd8", c2: "#e5243b", c3: "#c9ced6", paper: "#fffbf0", ink: "#0a1238" },
  birthdays: { c1: "#ff6f61", c2: "#f472b6", c3: "#7dd3fc", paper: "#fff1ee", ink: "#3d0f12" },
  fighters: { c1: "#ff6a00", c2: "#e11d2e", c3: "#7c3aed", paper: "#fff1e6", ink: "#2a0b02" },
  jeux: { c1: "#7c3aed", c2: "#e0249a", c3: "#06b6d4", paper: "#f6efff", ink: "#1e0b3d" },
  wanted: { c1: "#e8452c", c2: "#f7ebd3", c3: "#1d1a17", paper: "#f7ebd3", ink: "#1d1a17" },
  bibliotheque: { c1: "#3730a3", c2: "#c4b5fd", c3: "#f5f3ff", paper: "#f5f3ff", ink: "#15123d" },
  calendrier: { c1: "#0ea5e9", c2: "#1e3a8a", c3: "#fde047", paper: "#eef9ff", ink: "#08213a" },
  cinema: { c1: "#0b1e4a", c2: "#d7263d", c3: "#6d28d9", paper: "#eef1fb", ink: "#060f26" },
  "film-semaine": { c1: "#6d28d9", c2: "#d7263d", c3: "#0b1e4a", paper: "#f3eefd", ink: "#1a0838" },
  "bons-plans": { c1: "#34d399", c2: "#fff7e6", c3: "#f97316", paper: "#fff7e6", ink: "#05301f" },
  atelier: { c1: "#fde047", c2: "#111827", c3: "#ec4899", paper: "#fffbe0", ink: "#111827" },
};
export const RUBRICS: Rubric[] = NAV.filter((n) => n.id !== "membres").map((n) => ({ id: n.id, label: n.label, href: n.href, blurb: n.blurb, ...PAL[n.id] }));
export const ANNUAIRE: Rubric = { id: "membres", label: "Annuaire", href: "/#annuaire", blurb: "L'annuaire de la Guilde, grade par grade.", ...PAL.membres };
export const rubric = (id: string) => RUBRICS.find((r) => r.id === id) ?? ANNUAIRE;

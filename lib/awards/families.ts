// Familles de catégories des Awards : regroupement d'affichage seulement (programme de la page,
// cérémonie). Aucune donnée n'est déduite : une catégorie inconnue tombe dans « Autres distinctions ».
export interface CategoryFamily { id: string; label: string; romaji: string; color: string; ink: string }

export const CATEGORY_FAMILIES: readonly CategoryFamily[] = [
  { id: "prestige", label: "Les grandes distinctions", romaji: "Meiyo", color: "#e8b84a", ink: "#1a1305" },
  { id: "guilde", label: "Ceux qui font vivre la Guilde", romaji: "Nakama", color: "#4d9dff", ink: "#04101f" },
  { id: "duels", label: "Duos et duels", romaji: "Taiketsu", color: "#ff4f7b", ink: "#22040d" },
  { id: "omake", label: "Les distinctions à part", romaji: "Omake", color: "#2fc28e", ink: "#03170f" },
];
const OTHER: CategoryFamily = { id: "autres", label: "Autres distinctions", romaji: "Hoka", color: "#b27bff", ink: "#12051f" };

const BY_SLUG: Record<string, string> = {
  "ballon-d-or": "prestige", mvp: "prestige", "homme-de-l-annee": "prestige", "femme-de-l-annee": "prestige",
  "admin-de-l-annee": "guilde", "recruteur-de-l-annee": "guilde", "recrue-de-l-annee": "guilde", "animatrice-de-l-annee": "guilde",
  "duo-de-l-annee": "duels", "antagoniste-de-l-annee": "duels",
  "surcote-de-l-annee": "omake", "sous-cote-de-l-annee": "omake", "fantome-de-l-annee": "omake", "depart-de-l-annee": "omake", "jaize-d-or": "omake",
};

export function familyOfCategory(slug: string): CategoryFamily {
  const id = BY_SLUG[slug];
  return CATEGORY_FAMILIES.find((f) => f.id === id) ?? OTHER;
}

/** Regroupe des catégories par famille, dans l'ordre des familles puis de leur position. */
export function groupByFamily<T extends { slug: string }>(cats: readonly T[]): { family: CategoryFamily; items: T[] }[] {
  const out = new Map<string, { family: CategoryFamily; items: T[] }>();
  for (const c of cats) {
    const f = familyOfCategory(c.slug);
    const g = out.get(f.id) ?? { family: f, items: [] };
    g.items.push(c);
    out.set(f.id, g);
  }
  const order = [...CATEGORY_FAMILIES.map((f) => f.id), OTHER.id];
  return [...out.values()].sort((a, b) => order.indexOf(a.family.id) - order.indexOf(b.family.id));
}

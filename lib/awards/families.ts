// Familles de catégories des Awards : regroupement d'affichage (programme de la page, cérémonie,
// affiches). La famille vient de `config.family` quand l'admin l'a choisie, sinon de l'identifiant
// connu de la catégorie. Une catégorie inconnue tombe dans « Autres distinctions ».
export interface CategoryFamily { id: string; label: string; romaji: string; color: string; ink: string; emblem: string }

export const CATEGORY_FAMILIES: readonly CategoryFamily[] = [
  { id: "majeure", label: "Distinctions majeures", romaji: "Meiyo", color: "#e8b84a", ink: "#1a1305", emblem: "couronne" },
  { id: "communaute", label: "Communauté", romaji: "Nakama", color: "#4d9dff", ink: "#04101f", emblem: "banniere" },
  { id: "chaos", label: "Awards du chaos", romaji: "Konton", color: "#ff4f4f", ink: "#220404", emblem: "eclair" },
  { id: "relations", label: "Relations communautaires", romaji: "Kizuna", color: "#ff6fae", ink: "#22040f", emblem: "liens" },
  { id: "culture", label: "Culture otaku et moments cultes", romaji: "Bunka", color: "#2fc28e", ink: "#03170f", emblem: "livre" },
  { id: "hommage", label: "Hommage", romaji: "Kenshō", color: "#d9c48a", ink: "#16131a", emblem: "laurier" },
];
const OTHER: CategoryFamily = { id: "autres", label: "Autres distinctions", romaji: "Hoka", color: "#b27bff", ink: "#12051f", emblem: "etoile" };

export const FAMILY_IDS: readonly string[] = CATEGORY_FAMILIES.map((f) => f.id);

const BY_SLUG: Record<string, string> = {
  "ballon-d-or": "majeure", mvp: "majeure", "homme-de-l-annee": "majeure", "femme-de-l-annee": "majeure",
  "admin-de-l-annee": "communaute", "recruteur-de-l-annee": "communaute", "recrue-de-l-annee": "communaute",
  "animatrice-de-l-annee": "communaute", "recommandations-de-l-annee": "communaute",
  "antagoniste-de-l-annee": "chaos", "le-plus-maudit": "chaos", "maitre-du-fey": "chaos", "clash-de-l-annee": "chaos",
  "drama-de-l-annee": "chaos", "surcote-de-l-annee": "chaos", "sous-cote-de-l-annee": "chaos",
  "fantome-de-l-annee": "chaos", "depart-de-l-annee": "chaos",
  "duo-de-l-annee": "relations", "couple-de-l-annee": "relations",
  "anime-de-l-annee": "culture", "manga-le-plus-discute": "culture", "anime-sous-estime": "culture",
  "mot-de-l-annee": "culture", "note-vocale-de-l-annee": "culture",
  "jaize-d-or": "hommage",
};

export function familyOfCategory(slug: string, family?: string): CategoryFamily {
  const id = (family && FAMILY_IDS.includes(family) ? family : "") || BY_SLUG[slug];
  return CATEGORY_FAMILIES.find((f) => f.id === id) ?? OTHER;
}

/** Regroupe des catégories par famille, dans l'ordre des familles puis de leur position. */
export function groupByFamily<T extends { slug: string; config?: { family?: string } }>(cats: readonly T[]): { family: CategoryFamily; items: T[] }[] {
  const out = new Map<string, { family: CategoryFamily; items: T[] }>();
  for (const c of cats) {
    const f = familyOfCategory(c.slug, c.config?.family);
    const g = out.get(f.id) ?? { family: f, items: [] };
    g.items.push(c);
    out.set(f.id, g);
  }
  const order = [...CATEGORY_FAMILIES.map((f) => f.id), OTHER.id];
  return [...out.values()].sort((a, b) => order.indexOf(a.family.id) - order.indexOf(b.family.id));
}

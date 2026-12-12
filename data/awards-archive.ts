// Archives officielles des Guilde Otaku Awards, fournies et confirmées par l'organisateur.
// Source de référence pour les éditions passées : elle complète et corrige les palmarès
// saisis sur les fiches (sans jamais inventer de vote, de pourcentage ni de classement).
//
// Types de récompense :
// - individuel  : un membre.
// - collectif   : plusieurs membres réunis dans UNE candidature (duo, couple, drama…).
// - co-laureats : plusieurs gagnants indépendants dans la même catégorie.
// - oeuvre      : une ou plusieurs œuvres (anime, manga…), pas une distinction personnelle.
// - moment      : un mot, une expression, un moment communautaire.
// - hommage     : distinction honorifique, sans scrutin (Jaïze d'Or).
//
// `aliases` : anciennes formulations de la même distinction sur les fiches (famille
// normalisée, voir awardFamily), remplacées par l'entrée officielle pour cette année.
// Un lauréat sans `id` est cité par son nom (personne sans fiche publique connue).

export type ArchiveKind = "individuel" | "collectif" | "co-laureats" | "oeuvre" | "moment" | "hommage";
export type ArchiveGroup = "majeure" | "communaute" | "chaos" | "relations" | "culture" | "hommage";

export interface ArchiveLaureate { id?: number; name: string }
export interface ArchiveWork { title: string; type: "anime" | "manga" | "jeu" | "personnage" | "musique" | "ost" | "autre"; tmdb?: string }

export interface ArchiveEntry {
  id: string;
  year: number;
  /** Intitulé de la catégorie, sans l'année (« Ballon d'Or »). */
  category: string;
  group: ArchiveGroup;
  kind: ArchiveKind;
  laureates?: ArchiveLaureate[];
  works?: ArchiveWork[];
  /** Mot, expression ou moment récompensé. */
  moment?: string;
  /** Précision donnée par l'organisateur (« avec son talkie-walkie »). */
  note?: string;
  aliases?: string[];
  /** Les anciennes formulations sans année sont aussi remplacées (badge « Jaïze d'Or »). */
  replacesUndated?: boolean;
}

export const ARCHIVE_GROUP_LABEL: Record<ArchiveGroup, string> = {
  majeure: "Distinctions majeures", communaute: "Communauté", chaos: "Awards du chaos",
  relations: "Relations communautaires", culture: "Culture otaku et moments cultes", hommage: "Hommage",
};

const ROYS = { id: 5, name: "Roys" }, DON = { id: 4, name: "Don Sergio" }, REMY = { id: 18, name: "Remy" };
const SASKE = { id: 24, name: "Saske Kun" }, GODWIN = { id: 27, name: "Godwin" }, KEVIN = { id: 11, name: "Kévin" };
const BASH = { id: 14, name: "Bash" };

export const AWARDS_ARCHIVE: readonly ArchiveEntry[] = [
  // ── 2024 ── (les autres distinctions 2024 restent celles des fiches)
  { id: "2024-mvp", year: 2024, category: "MVP", group: "majeure", kind: "individuel", laureates: [REMY], aliases: ["mvp", "mvp des otaku awards"] },

  // ── 2025 ── palmarès officiel complet
  { id: "2025-ballon-d-or", year: 2025, category: "Ballon d'Or", group: "majeure", kind: "individuel", laureates: [ROYS], aliases: ["ballon d'or"] },
  { id: "2025-mvp", year: 2025, category: "MVP", group: "majeure", kind: "individuel", laureates: [ROYS], aliases: ["mvp"] },
  { id: "2025-homme", year: 2025, category: "Homme de l'année", group: "majeure", kind: "individuel", laureates: [ROYS], aliases: ["homme de l'annee"] },
  // Divine est Saske Kun (confirmé par l'organisateur le 12 décembre 2026).
  { id: "2025-femme", year: 2025, category: "Femme de l'année", group: "majeure", kind: "individuel", laureates: [SASKE], aliases: ["femme de l'annee"] },

  { id: "2025-admin", year: 2025, category: "Meilleur Admin", group: "communaute", kind: "individuel", laureates: [DON], aliases: ["admin de l'annee", "meilleur admin"] },
  { id: "2025-recruteur", year: 2025, category: "Meilleur Recruteur", group: "communaute", kind: "individuel", laureates: [DON], aliases: ["recruteur de l'annee", "meilleur recruteur"] },
  { id: "2025-recrue", year: 2025, category: "Recrue de l'année", group: "communaute", kind: "individuel", laureates: [{ id: 40, name: "Traicy" }], aliases: ["recrue de l'annee"] },
  { id: "2025-animatrice", year: 2025, category: "Meilleure Animatrice de jeux", group: "communaute", kind: "individuel", laureates: [{ id: 28, name: "Séréna" }], aliases: ["animatrice de l'annee", "meilleure animatrice de jeux"] },
  { id: "2025-recommandations", year: 2025, category: "L'Homme des recommandations", group: "communaute", kind: "individuel", laureates: [BASH], aliases: ["l'homme des recommandations"] },

  { id: "2025-antagoniste", year: 2025, category: "Antagoniste de l'année", group: "chaos", kind: "individuel", laureates: [REMY], aliases: ["antagoniste de l'annee", "antagoniste"] },
  { id: "2025-maudit", year: 2025, category: "Le plus maudit de l'année", group: "chaos", kind: "individuel", laureates: [REMY], aliases: ["le plus maudit de l'annee"] },
  { id: "2025-fey", year: 2025, category: "Maître du Fey", group: "chaos", kind: "individuel", laureates: [KEVIN], aliases: ["maitre du fey"] },
  { id: "2025-clash", year: 2025, category: "Clash de l'année", group: "chaos", kind: "individuel", laureates: [KEVIN], aliases: ["clash de l'annee"] },
  { id: "2025-drama", year: 2025, category: "Drama de l'année", group: "chaos", kind: "collectif", laureates: [KEVIN, { id: 44, name: "Prunelle" }, { name: "Bebear" }], aliases: ["drama de l'annee"] },
  { id: "2025-surcote", year: 2025, category: "Surcoté de l'année", group: "chaos", kind: "individuel", laureates: [{ id: 8, name: "Mike" }], aliases: ["surcote", "surcote de l'annee"] },
  { id: "2025-souscote", year: 2025, category: "Sous-coté de l'année", group: "chaos", kind: "co-laureats", laureates: [GODWIN, { id: 52, name: "Marie Esther" }], aliases: ["sous cote", "sous cotee", "sous cote de l'annee", "sous cotee de l'annee"] },
  { id: "2025-fantome", year: 2025, category: "Fantôme de l'année", group: "chaos", kind: "individuel", laureates: [{ id: 55, name: "Brian Obame" }], aliases: ["fantome de l'annee"] },
  { id: "2025-depart", year: 2025, category: "Meilleur Départ", group: "chaos", kind: "individuel", laureates: [{ id: 23, name: "Bruni" }], aliases: ["depart de l'annee", "meilleur depart"] },

  { id: "2025-duo", year: 2025, category: "Duo de l'année", group: "relations", kind: "collectif", laureates: [BASH, { id: 15, name: "Oxance" }], aliases: ["duo de l'annee", "duo de l'annee avec bvsh"], replacesUndated: true },
  { id: "2025-couple", year: 2025, category: "Meilleur Couple", group: "relations", kind: "collectif", laureates: [GODWIN, SASKE], aliases: ["meilleur couple", "couple de l'annee"] },

  { id: "2025-nv", year: 2025, category: "Meilleure NV de l'année", group: "culture", kind: "individuel", laureates: [BASH], note: "Avec son talkie-walkie", aliases: ["meilleure nv de l'annee"] },
  { id: "2025-mot", year: 2025, category: "Mot de l'année", group: "culture", kind: "moment", moment: "Intelligence émotionnelle" },
  { id: "2025-anime", year: 2025, category: "Anime de l'année", group: "culture", kind: "oeuvre", works: [{ title: "My Hero Academia", type: "anime" }] },
  { id: "2025-manga-parle", year: 2025, category: "Manga qui a le plus fait parler le groupe", group: "culture", kind: "oeuvre", works: [{ title: "One Piece", type: "manga" }, { title: "My Hero Academia", type: "manga" }] },
  { id: "2025-anime-oublie", year: 2025, category: "Anime dont on n'a pas assez parlé", group: "culture", kind: "oeuvre", works: [{ title: "Bleach", type: "anime" }, { title: "Sanda", type: "anime" }] },

  { id: "2025-jaize", year: 2025, category: "Jaïze d'Or", group: "hommage", kind: "hommage", laureates: [{ id: 2, name: "Jaïze" }], aliases: ["jaize d'or"], replacesUndated: true },
];

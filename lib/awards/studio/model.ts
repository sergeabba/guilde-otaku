// Modèle commun des affiches des Awards (studio provisoire, simulation, affiches officielles
// et publiques). Module pur, utilisable côté navigateur et côté serveur : il ne lit aucun
// décompte et ne publie rien.

export const FORMATS = {
  post: [1080, 1350], square: [1080, 1080], story: [1080, 1920],
  landscape: [1920, 1080], large: [2160, 2700], a4: [2480, 3508],
} as const;
export type FormatKey = keyof typeof FORMATS;
export const FORMAT_LABELS: Record<FormatKey, string> = {
  post: "Publication", square: "Carré", story: "Story", landscape: "Paysage", large: "Grand", a4: "A4",
};

export const COMPOSITIONS = ["winner", "podium"] as const;
export type Composition = (typeof COMPOSITIONS)[number];
export const COMPOSITION_LABELS: Record<Composition, string> = { winner: "Vainqueur", podium: "Podium" };
const COMPOSITION_SLUG: Record<Composition, string> = { winner: "vainqueur", podium: "podium" };

export const STYLES = ["prestige", "manga", "cinematic", "duo"] as const;
export type PosterStyle = (typeof STYLES)[number];
export type StyleChoice = "auto" | PosterStyle;
export const STYLE_LABELS: Record<PosterStyle, string> = {
  prestige: "Prestige : or et noir", manga: "Manga Impact : vermillon et ivoire",
  cinematic: "Cinematic : festival", duo: "Duo : portraits croisés",
};

export const isComposition = (v: unknown): v is Composition => COMPOSITIONS.includes(v as Composition);
export const isStyleChoice = (v: unknown): v is StyleChoice => v === "auto" || STYLES.includes(v as PosterStyle);

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");

/** Direction choisie automatiquement d'après l'intitulé de la catégorie. */
export function autoStyle(title: string): PosterStyle {
  const t = plain(title);
  if (/ballon d'or|homme de|femme de|admin|jaize|recrue/.test(t)) return "prestige";
  if (/duo|couple|groupe/.test(t)) return "duo";
  if (/anime|manga|oeuvre|recommandation/.test(t)) return "cinematic";
  return "manga";
}
export const resolveStyle = (choice: StyleChoice, title: string): PosterStyle => (choice === "auto" ? autoStyle(title) : choice);

export interface Media {
  src: string;
  /** « cover » : jaquette d'œuvre, montrée entière. « portrait » : recadrage sur le point focal. */
  kind: "portrait" | "cover";
  fx: number; fy: number; zoom: number;
}
export interface Entry { name: string; media: Media[]; stats?: string; sub?: string }
export interface Place { place: number; entries: Entry[] }

export interface PosterModel {
  composition: Composition;
  style: PosterStyle;
  category: string;
  year: number;
  /** Mention au-dessus du nom du premier (« Lauréat », « Co-lauréats », « Nomination »). */
  kicker: string;
  /** Marquage obligatoire des visuels non officiels. */
  status: "simulation" | "provisoire" | null;
  places: Place[];
}

export const STATUS_TEXT = {
  simulation: "SIMULATION : AUCUN RÉSULTAT RÉEL",
  provisoire: "PROVISOIRE ET CONFIDENTIEL",
} as const;

/**
 * Composition réellement dessinée : un podium n'existe qu'avec au moins deux places
 * attribuées. Aucune place n'est jamais complétée artificiellement.
 */
export function effectiveComposition(wanted: Composition, places: Place[]): Composition {
  return wanted === "podium" && places.filter((p) => p.entries.length).length > 1 ? "podium" : "winner";
}

export function winnerKicker(entries: Entry[], collective = false): string {
  if (entries.length > 1) return "Co-lauréats";
  return collective ? "Lauréats" : "Lauréat";
}

export function buildModel(input: Omit<PosterModel, "composition" | "places"> & { composition: Composition; places: Place[] }): PosterModel {
  const places = input.places.filter((p) => p.entries.length && p.place >= 1 && p.place <= 3).sort((a, b) => a.place - b.place);
  const composition = effectiveComposition(input.composition, places);
  return { ...input, composition, places: composition === "winner" ? places.slice(0, 1) : places };
}

export const slugify = (s: string) => plain(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Nom de fichier : statut, édition, catégorie, composition, direction et format. */
export function posterFilename(m: Pick<PosterModel, "status" | "year" | "category" | "composition" | "style">, id: number, format: string, ext: string): string {
  const prefix = m.status === "simulation" ? "simulation" : m.status === "provisoire" ? "confidentiel" : "awards";
  return `${prefix}-${m.year}-${String(id).padStart(2, "0")}-${slugify(m.category)}-${COMPOSITION_SLUG[m.composition]}-${m.style}-${format}.${ext === "jpeg" ? "jpg" : ext}`;
}

// Creative Studio de la Guilde (méthode Flyer Carousel adaptée, voir .claude/skills/flyer-carousel).
// Module pur, importable dans le navigateur et sur le serveur : modèles, compositions,
// formats, options de personnalisation et validation d'une diapositive.
//
// Une diapositive = un modèle (ce qu'on annonce) + une composition (comment on le montre)
// + des réglages. Le rendu est fait sur le serveur (next/og), identique à l'aperçu.

export type TemplateFamily = "awards" | "communaute";

export const COMPOSITIONS = ["vedette", "affiche", "duel", "galerie", "titre", "liste"] as const;
export type Composition = (typeof COMPOSITIONS)[number];
export const COMPOSITION_LABEL: Record<Composition, string> = {
  vedette: "Vedette (grand portrait, nom géant)",
  affiche: "Couverture (portrait plein cadre)",
  duel: "Face-à-face (coupe en biais)",
  galerie: "Galerie (cases de manga)",
  titre: "Titrage (le texte est l'image)",
  liste: "Liste (palmarès, programme)",
};

export interface TemplateDef {
  id: string;
  family: TemplateFamily;
  label: string;
  /** Nombre de membres attendus [min, max]. */
  members: [number, number];
  compositions: Composition[];
  kicker: string;
  headline: string;
  sub?: string;
  /** Lignes de liste par défaut (palmarès, catégories). */
  rows?: boolean;
  /** Une image d'œuvre (jaquette) peut remplacer les portraits. */
  work?: boolean;
  gold?: boolean;
}

const T = (d: TemplateDef) => d;

export const TEMPLATES: TemplateDef[] = [
  // ── Awards ──
  T({ id: "aw-annonce", family: "awards", label: "Annonce officielle", members: [0, 3], compositions: ["titre", "vedette", "galerie"], kicker: "Guilde Otaku Awards", headline: "La saison est ouverte", sub: "Catégories, nominations, votes : tout se passe sur le site." }),
  T({ id: "aw-categories", family: "awards", label: "Annonce des catégories", members: [0, 0], compositions: ["liste", "titre"], kicker: "Programme", headline: "Les catégories", rows: true }),
  T({ id: "aw-nomination", family: "awards", label: "Nomination individuelle", members: [1, 1], compositions: ["vedette", "affiche"], kicker: "Nomination", headline: "" }),
  T({ id: "aw-nomination-collective", family: "awards", label: "Nomination collective", members: [2, 8], compositions: ["galerie", "duel"], kicker: "Nomination", headline: "" }),
  T({ id: "aw-laureat", family: "awards", label: "Lauréat individuel", members: [1, 1], compositions: ["vedette", "affiche"], kicker: "Lauréat", headline: "" }),
  T({ id: "aw-duo", family: "awards", label: "Duo de l'année", members: [2, 2], compositions: ["duel", "galerie"], kicker: "Lauréats", headline: "Duo de l'année" }),
  T({ id: "aw-couple", family: "awards", label: "Couple de l'année", members: [2, 2], compositions: ["duel", "galerie"], kicker: "Lauréats", headline: "Couple de l'année" }),
  T({ id: "aw-co-laureats", family: "awards", label: "Co-lauréats", members: [2, 4], compositions: ["galerie", "duel"], kicker: "Co-lauréats", headline: "" }),
  T({ id: "aw-drama", family: "awards", label: "Drama de l'année", members: [2, 8], compositions: ["duel", "galerie"], kicker: "Konton", headline: "Drama de l'année" }),
  T({ id: "aw-anime", family: "awards", label: "Anime de l'année", members: [0, 0], compositions: ["affiche", "titre"], kicker: "Bunka", headline: "Anime de l'année", work: true }),
  T({ id: "aw-manga", family: "awards", label: "Manga de l'année", members: [0, 0], compositions: ["affiche", "titre"], kicker: "Bunka", headline: "Manga de l'année", work: true }),
  T({ id: "aw-mot", family: "awards", label: "Mot de l'année", members: [0, 2], compositions: ["titre"], kicker: "Mot de l'année", headline: "" }),
  T({ id: "aw-note-vocale", family: "awards", label: "Meilleure note vocale", members: [1, 2], compositions: ["vedette", "titre"], kicker: "Note vocale de l'année", headline: "" }),
  T({ id: "aw-ballon-or", family: "awards", label: "Ballon d'Or", members: [1, 1], compositions: ["vedette", "affiche"], kicker: "Ballon d'Or", headline: "", gold: true }),
  T({ id: "aw-jaize-or", family: "awards", label: "Jaïze d'Or (hommage)", members: [0, 1], compositions: ["titre", "vedette"], kicker: "Hommage annuel de la Guilde", headline: "Jaïze d'Or", gold: true }),
  T({ id: "aw-palmares", family: "awards", label: "Palmarès complet", members: [0, 0], compositions: ["liste"], kicker: "Palmarès", headline: "", rows: true }),
  // ── Communauté ──
  T({ id: "co-anniversaire", family: "communaute", label: "Anniversaire", members: [1, 1], compositions: ["vedette", "affiche"], kicker: "Joyeux anniversaire", headline: "" }),
  T({ id: "co-nouveau", family: "communaute", label: "Nouveau membre", members: [1, 1], compositions: ["affiche", "vedette"], kicker: "Bienvenue dans la Guilde", headline: "" }),
  T({ id: "co-honneur", family: "communaute", label: "Otaku mis à l'honneur", members: [1, 1], compositions: ["vedette", "affiche"], kicker: "Otaku de la semaine", headline: "" }),
  T({ id: "co-equipe", family: "communaute", label: "Équipe", members: [2, 11], compositions: ["galerie"], kicker: "La Guilde présente", headline: "" }),
  T({ id: "co-distinction", family: "communaute", label: "Distinction historique", members: [1, 2], compositions: ["vedette", "titre"], kicker: "Hall of Fame", headline: "" }),
  T({ id: "co-evenement", family: "communaute", label: "Événement communautaire", members: [0, 8], compositions: ["titre", "galerie"], kicker: "Événement", headline: "" }),
  T({ id: "co-concert", family: "communaute", label: "Concert", members: [0, 4], compositions: ["affiche", "titre"], kicker: "Concert", headline: "", work: true }),
  T({ id: "co-sortie", family: "communaute", label: "Sortie", members: [0, 8], compositions: ["galerie", "titre"], kicker: "Sortie de la Guilde", headline: "" }),
  T({ id: "co-expo", family: "communaute", label: "Exposition Futilités", members: [0, 0], compositions: ["affiche", "titre"], kicker: "Futilités", headline: "Nouvelle salle", work: true }),
  T({ id: "co-annonce", family: "communaute", label: "Annonce importante", members: [0, 1], compositions: ["titre"], kicker: "Annonce", headline: "" }),
  T({ id: "co-weekly", family: "communaute", label: "Guilde Otaku Weekly", members: [0, 4], compositions: ["galerie", "titre", "liste"], kicker: "Guilde Otaku Weekly", headline: "Cette semaine", rows: true }),
  T({ id: "co-retro", family: "communaute", label: "Rétrospective annuelle", members: [0, 12], compositions: ["galerie", "titre", "liste"], kicker: "Rétrospective", headline: "", rows: true }),
];
export const TEMPLATE_BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

// ── Formats ──────────────────────────────────────────────────────────────────
// Toute composition est dessinée sur une base de 1080 px de large (marges de 60 px),
// puis agrandie d'un facteur k : 2160 × 2700 est le format portrait dessiné deux fois plus grand.
export const STUDIO_FORMATS = {
  carre: { w: 1080, h: 1080, k: 1, label: "Carré 1080 × 1080" },
  portrait: { w: 1080, h: 1350, k: 1, label: "Portrait 1080 × 1350" },
  story: { w: 1080, h: 1920, k: 1, label: "Story 1080 × 1920" },
  paysage: { w: 1920, h: 1080, k: 1, label: "Paysage 1920 × 1080" },
  impression: { w: 1080, h: 1350, k: 2, label: "Impression 2160 × 2700" },
  a4: { w: 1080, h: 1527, k: 2480 / 1080, label: "PDF A4 (300 ppp)" },
} as const;
export type StudioFormat = keyof typeof STUDIO_FORMATS;
export const STUDIO_FORMAT_IDS = Object.keys(STUDIO_FORMATS) as StudioFormat[];
/** Dimensions finales en pixels. */
export const pixelSize = (f: StudioFormat): [number, number] => {
  const d = STUDIO_FORMATS[f];
  return [Math.round(d.w * d.k), Math.round(d.h * d.k)];
};

export const FILE_TYPES = ["png", "jpeg", "pdf", "zip"] as const;
export type FileType = (typeof FILE_TYPES)[number];

// ── Réglages ─────────────────────────────────────────────────────────────────
export const PALETTES = ["membre", "grade", "awards", "or", "encre", "perso"] as const;
export type PaletteSource = (typeof PALETTES)[number];
export const PALETTE_LABEL: Record<PaletteSource, string> = {
  membre: "Thème personnel du membre", grade: "Couleur du grade", awards: "Encre des Awards", or: "Or du Ballon d'Or", encre: "Encre et ivoire", perso: "Couleurs choisies",
};
export const BACKGROUNDS = ["encre", "couleur", "papier"] as const;
export type Background = (typeof BACKGROUNDS)[number];
export const BACKGROUND_LABEL: Record<Background, string> = { encre: "Encre", couleur: "Couleur pleine", papier: "Papier" };
export const TEXTURES = ["aucune", "trame", "rayons", "vitesse"] as const;
export type StudioTexture = (typeof TEXTURES)[number];
export const TEXTURE_LABEL: Record<StudioTexture, string> = { aucune: "Aucune", trame: "Trame manga", rayons: "Rayons", vitesse: "Lignes de vitesse" };
export const TYPOS = ["gravure", "condense"] as const;
export type Typo = (typeof TYPOS)[number];
export const TYPO_LABEL: Record<Typo, string> = { gravure: "Dela Gothic (titrage)", condense: "Barlow Condensed (affiche)" };

export interface Framing { x: number; y: number; z: number }

export interface SlideRow { label: string; value: string; memberIds?: number[]; gold?: boolean }

export interface SlideSpec {
  template: string;
  composition: Composition;
  memberIds: number[];
  face: "anime" | "real";
  /** Recadrage propre à cette affiche, par membre (sinon celui de la fiche). */
  framing: Record<string, Framing>;
  kicker: string;
  headline: string;
  sub: string;
  /** Ligne de pied : date, lieu, édition. */
  footer: string;
  rows: SlideRow[];
  /** Image d'œuvre ou d'illustration (chemin du site ou hôte autorisé). */
  imageUrl: string;
  palette: PaletteSource;
  primary: string;
  accent: string;
  background: Background;
  texture: StudioTexture;
  typo: Typo;
  showSeal: boolean;
  showBrand: boolean;
  /** Année affichée (édition), vide pour aucune. */
  year: string;
}

const HEX = /^#[0-9a-f]{6}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);
const num = (v: unknown, min: number, max: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : d; };

export function defaultSpec(templateId: string): SlideSpec {
  const t = TEMPLATE_BY_ID.get(templateId) ?? TEMPLATES[0];
  return {
    template: t.id, composition: t.compositions[0], memberIds: [], face: "anime", framing: {},
    kicker: t.kicker, headline: t.headline, sub: t.sub ?? "", footer: "", rows: [], imageUrl: "",
    palette: t.gold ? "or" : t.family === "awards" ? "awards" : "membre", primary: "#d7332b", accent: "#c9a84c",
    background: "encre", texture: t.gold ? "rayons" : "aucune", typo: "gravure", showSeal: t.family === "awards", showBrand: true,
    year: t.family === "awards" ? String(new Date().getFullYear()) : "",
  };
}

/** Valide et borne une diapositive reçue (navigateur ou modèle enregistré). */
export function normalizeSpec(raw: unknown): SlideSpec {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t = TEMPLATE_BY_ID.get(String(o.template)) ?? TEMPLATES[0];
  const d = defaultSpec(t.id);
  const ids = Array.isArray(o.memberIds) ? [...new Set(o.memberIds.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))].slice(0, Math.max(t.members[1], 0)) : [];
  const framing: Record<string, Framing> = {};
  if (o.framing && typeof o.framing === "object") {
    for (const [k, v] of Object.entries(o.framing as Record<string, unknown>)) {
      if (!ids.includes(Number(k)) || !v || typeof v !== "object") continue;
      const f = v as Record<string, unknown>;
      framing[k] = { x: num(f.x, 0, 100, 50), y: num(f.y, 0, 100, 20), z: num(f.z, 1, 3, 1) };
    }
  }
  const rows = Array.isArray(o.rows) ? o.rows.slice(0, 16).map((r) => {
    const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
    const mids = Array.isArray(x.memberIds) ? x.memberIds.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 3) : [];
    return { label: str(x.label, 80), value: str(x.value, 120), ...(mids.length ? { memberIds: mids } : {}), ...(x.gold ? { gold: true } : {}) };
  }).filter((r) => r.label || r.value) : [];
  const img = str(o.imageUrl, 500).trim();
  return {
    template: t.id,
    composition: pick(t.compositions, o.composition, d.composition),
    memberIds: ids,
    face: o.face === "real" ? "real" : "anime",
    framing,
    kicker: str(o.kicker ?? d.kicker, 60),
    headline: str(o.headline ?? d.headline, 90),
    sub: str(o.sub ?? d.sub, 220),
    footer: str(o.footer, 90),
    rows,
    imageUrl: img.startsWith("/") || img.startsWith("https://") ? img : "",
    palette: pick(PALETTES, o.palette, d.palette),
    primary: HEX.test(String(o.primary)) ? String(o.primary) : d.primary,
    accent: HEX.test(String(o.accent)) ? String(o.accent) : d.accent,
    background: pick(BACKGROUNDS, o.background, d.background),
    texture: pick(TEXTURES, o.texture, d.texture),
    typo: pick(TYPOS, o.typo, d.typo),
    showSeal: o.showSeal === undefined ? d.showSeal : !!o.showSeal,
    showBrand: o.showBrand === undefined ? d.showBrand : !!o.showBrand,
    year: /^\d{4}$/.test(String(o.year ?? "")) ? String(o.year) : "",
  };
}

/** Mots visibles (règle Flyer Carousel : 25 au plus par diapositive, hors listes). */
export function wordCount(s: Pick<SlideSpec, "kicker" | "headline" | "sub" | "footer">): number {
  return [s.kicker, s.headline, s.sub, s.footer].join(" ").split(/\s+/).filter(Boolean).length;
}

/** Avertissements affichés dans le studio avant export (aucun ne bloque). */
export function slideWarnings(s: SlideSpec): string[] {
  const t = TEMPLATE_BY_ID.get(s.template);
  const w: string[] = [];
  if (t && s.memberIds.length < t.members[0]) w.push(`Ce modèle attend au moins ${t.members[0]} membre${t.members[0] > 1 ? "s" : ""}.`);
  if (s.composition !== "liste" && wordCount(s) > 25) w.push(`${wordCount(s)} mots : au-delà de 25, l'affiche se lit mal sur un téléphone.`);
  if (!s.headline.trim() && !s.memberIds.length && s.composition !== "liste") w.push("Pas de titre ni de membre : il manque un point focal.");
  if (s.composition === "liste" && !s.rows.length) w.push("La liste est vide.");
  return w;
}

/** Nom de fichier lisible et sans accents. */
export function slideFileName(s: Pick<SlideSpec, "template" | "headline">, index: number, format: StudioFormat, ext: string): string {
  const base = (s.headline || TEMPLATE_BY_ID.get(s.template)?.label || "affiche").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "affiche";
  return `guilde-${String(index + 1).padStart(2, "0")}-${base}-${format}.${ext}`;
}

// Direction artistique des cartes de collection : familles artistiques, polices, éditions et
// réglages de l'administrateur. Module pur (importable dans le navigateur et sur le serveur).
//
// Ordre de priorité d'une carte : portrait anime > personnage > identité (thème personnel) >
// univers > pouvoirs > réglages de l'administrateur (qui l'emportent quand ils existent) >
// grade. Le grade ne décide jamais de la composition : il ne donne que le sceau (nom, emblème,
// matière) posé sur la carte.

export const ART_FAMILIES = [
  "ninja", "spirituel", "magique", "energetique", "alchimique", "celeste", "cyberpunk", "manga",
  "fantastique", "urbain", "gothique", "sportif", "oceanique", "nature", "comique", "cinematographique",
] as const;
export type ArtFamily = (typeof ART_FAMILIES)[number];

export const FAMILY_LABEL: Record<ArtFamily, string> = {
  ninja: "Ninja", spirituel: "Spirituel", magique: "Magique", energetique: "Énergétique", alchimique: "Alchimique",
  celeste: "Céleste", cyberpunk: "Cyberpunk", manga: "Manga classique", fantastique: "Fantastique", urbain: "Urbain",
  gothique: "Gothique", sportif: "Sportif", oceanique: "Océanique", nature: "Nature", comique: "Comique",
  cinematographique: "Cinématographique",
};

/** Polices des cartes (assets/fonts/card, licence SIL OFL ; Barlow et Dela Gothic One : assets/fonts). */
export const CARD_FONTS = [
  "dela", "bangers", "kaushan", "playfair", "cinzel", "medieval", "fraktur", "bebas", "orbitron",
  "audiowide", "anton", "caveat", "cormorant", "fell", "barlow",
] as const;
export type CardFont = (typeof CARD_FONTS)[number];

export const FONT_INFO: Record<CardFont, { label: string; style: string; family: string; file: string | null; css: string }> = {
  dela: { label: "Dela Gothic One", style: "Manga", family: "Dela Gothic One", file: null, css: "var(--gk-font-display)" },
  bangers: { label: "Bangers", style: "Bande dessinée", family: "Bangers", file: "card-bangers.ttf", css: "Bangers, var(--gk-font-display)" },
  kaushan: { label: "Kaushan Script", style: "Calligraphie au pinceau", family: "Kaushan Script", file: "card-kaushan.ttf", css: "'Kaushan Script', cursive" },
  playfair: { label: "Playfair Display", style: "Éditorial", family: "Playfair Display", file: "card-playfair.ttf", css: "'Playfair Display', serif" },
  cinzel: { label: "Cinzel Decorative", style: "Fantasy", family: "Cinzel Decorative", file: "card-cinzel.ttf", css: "'Cinzel Decorative', serif" },
  medieval: { label: "MedievalSharp", style: "Médiéval", family: "MedievalSharp", file: "card-medieval.ttf", css: "MedievalSharp, serif" },
  fraktur: { label: "UnifrakturMaguntia", style: "Gothique", family: "UnifrakturMaguntia", file: "card-fraktur.ttf", css: "UnifrakturMaguntia, serif" },
  bebas: { label: "Bebas Neue", style: "Cinématographique", family: "Bebas Neue", file: "card-bebas.ttf", css: "'Bebas Neue', sans-serif" },
  orbitron: { label: "Orbitron", style: "Futuriste", family: "Orbitron", file: "card-orbitron.ttf", css: "Orbitron, sans-serif" },
  audiowide: { label: "Audiowide", style: "Cyberpunk", family: "Audiowide", file: "card-audiowide.ttf", css: "Audiowide, sans-serif" },
  anton: { label: "Anton", style: "Sport", family: "Anton", file: "card-anton.ttf", css: "Anton, sans-serif" },
  caveat: { label: "Caveat", style: "Manuscrit", family: "Caveat", file: "card-caveat.ttf", css: "var(--gk-font-hand)" },
  cormorant: { label: "Cormorant Garamond", style: "Élégant", family: "Cormorant Garamond", file: "card-cormorant.ttf", css: "'Cormorant Garamond', serif" },
  fell: { label: "IM Fell English SC", style: "Gravure", family: "IM Fell English SC", file: "card-fell.ttf", css: "'IM Fell English SC', serif" },
  barlow: { label: "Barlow Condensed", style: "Minimaliste", family: "Barlow Condensed", file: null, css: "var(--gk-font-ui)" },
};

/** Police de repli déclarée (jamais silencieuse) quand une police n'a pas un caractère du texte. */
export const FONT_FALLBACK: Record<CardFont, CardFont> = {
  dela: "barlow", bangers: "anton", kaushan: "caveat", playfair: "cormorant", cinzel: "cormorant",
  medieval: "fell", fraktur: "fell", bebas: "anton", orbitron: "audiowide", audiowide: "barlow",
  anton: "bebas", caveat: "kaushan", cormorant: "playfair", fell: "cormorant", barlow: "dela",
};

export const COMPOSITIONS = ["affiche", "arche", "diagonale", "cinema", "editorial", "cadre"] as const;
export type Composition = (typeof COMPOSITIONS)[number];
export const COMPOSITION_LABEL: Record<Composition, string> = {
  affiche: "Affiche plein cadre", arche: "Arche", diagonale: "Cases en diagonale", cinema: "Cinémascope",
  editorial: "Magazine", cadre: "Carte de joueur",
};

export const BACKGROUNDS = ["degrade", "uni", "rayonnant", "partage"] as const;
export type CardBackground = (typeof BACKGROUNDS)[number];
export const BACKGROUND_LABEL: Record<CardBackground, string> = { degrade: "Dégradé", uni: "Uni", rayonnant: "Rayonnant", partage: "Partagé en deux" };

export const CARD_TEXTURES = ["aucune", "grain", "trame", "papier", "lignes", "holo"] as const;
export type CardTexture = (typeof CARD_TEXTURES)[number];
export const CARD_TEXTURE_LABEL: Record<CardTexture, string> = { aucune: "Aucune", grain: "Grain", trame: "Trame manga", papier: "Papier", lignes: "Lignes d'écran", holo: "Holographique" };

export const FRAMES = ["metal", "trait", "double", "ornement", "neon", "aucun"] as const;
export type CardFrame = (typeof FRAMES)[number];
export const FRAME_LABEL: Record<CardFrame, string> = { metal: "Liseré métal", trait: "Trait encré", double: "Double filet", ornement: "Coins ornés", neon: "Néon", aucun: "Sans cadre" };

export const ORNAMENTS = ["aucun", "cercle", "etoiles", "vagues", "feuilles", "eclairs", "engrenages", "nuages", "flammes"] as const;
export type CardOrnament = (typeof ORNAMENTS)[number];
export const ORNAMENT_LABEL: Record<CardOrnament, string> = {
  aucun: "Aucune", cercle: "Cercle magique", etoiles: "Étoiles", vagues: "Vagues", feuilles: "Feuilles",
  eclairs: "Éclairs", engrenages: "Engrenages", nuages: "Nuages", flammes: "Flammes",
};

export const EFFECTS = ["aucun", "rayons", "vitesse", "eclats", "grille"] as const;
export type CardEffect = (typeof EFFECTS)[number];
export const EFFECT_LABEL: Record<CardEffect, string> = { aucun: "Aucun", rayons: "Rayons", vitesse: "Lignes de vitesse", eclats: "Éclats", grille: "Grille" };

export const ALIGNS = ["left", "center", "right"] as const;
export type CardAlign = (typeof ALIGNS)[number];
export const ALIGN_LABEL: Record<CardAlign, string> = { left: "Gauche", center: "Centre", right: "Droite" };

export const CARD_EDITIONS = ["original", "gravure", "signature", "manga", "cinematique", "collector", "anniversaire", "awards"] as const;
export type CardEdition = (typeof CARD_EDITIONS)[number];
export const EDITION_LABEL: Record<CardEdition, string> = {
  original: "Original Character", gravure: "Gravure D.3", signature: "Character Signature", manga: "Manga",
  cinematique: "Cinématique", collector: "Collector", anniversaire: "Anniversaire", awards: "Awards",
};
export const EDITION_HINT: Record<CardEdition, string> = {
  original: "La composition de la famille artistique du membre.",
  gravure: "La carte Gravure D.3 d'origine (diptyque et liseré de matière).",
  signature: "Bord blanc de carte signée, signature manuscrite et cachet doré.",
  manga: "Portrait en noir et blanc tramé, cases encrées, une seule couleur d'accent.",
  cinematique: "Format cinémascope, bandes noires, grain et générique.",
  collector: "Cadre holographique, vernis irisé et numérotation.",
  anniversaire: "Guirlande et date d'anniversaire (seulement si elle est renseignée).",
  awards: "Couronne de laurier et vraies distinctions (seulement si le membre en a).",
};

export const VISIBLE_KEYS = ["name", "number", "character", "universe", "rank", "emblem", "stats", "powers", "special", "awards", "quote", "logo"] as const;
export type VisibleKey = (typeof VISIBLE_KEYS)[number];
export const VISIBLE_LABEL: Record<VisibleKey, string> = {
  name: "Nom", number: "Numéro", character: "Personnage", universe: "Univers", rank: "Grade", emblem: "Emblème du grade",
  stats: "Statistiques", powers: "Pouvoirs", special: "Attaque spéciale", awards: "Distinctions", quote: "Phrase (bio)", logo: "Logo de la Guilde",
};

export interface CardTypo {
  name?: CardFont;
  title?: CardFont;
  /** Facteur de taille du nom (0,7 à 1,3). */
  size?: number;
  color?: string;
  align?: CardAlign;
  /** Interlettrage en pixels (-4 à 16). */
  tracking?: number;
  outline?: boolean;
  shadow?: boolean;
}

/** Réglages de la carte enregistrés dans extras.card. Tout est facultatif : absent = automatique. */
export interface CardDesign {
  /** Ancien réglage (couleur forcée), conservé. */
  color?: string;
  /** Ancien motif de la Gravure (points, trame, vitesse, rayons), conservé. */
  motif?: "points" | "vitesse" | "trame" | "rayons";
  family?: ArtFamily;
  edition?: CardEdition;
  composition?: Composition;
  secondary?: string;
  background?: CardBackground;
  bgColor?: string;
  texture?: CardTexture;
  frame?: CardFrame;
  ornament?: CardOrnament;
  effect?: CardEffect;
  /** 0 (discret) à 3 (intense). */
  intensity?: number;
  /** Cadrage du portrait sur la carte (pourcentages) et zoom (1 à 2). */
  focus?: { x: number; y: number };
  zoom?: number;
  typo?: CardTypo;
  show?: Partial<Record<VisibleKey, boolean>>;
  /** Vrai : la carte ne suit plus l'automatique (thème, portrait) tant qu'on ne la réinitialise pas. */
  locked?: boolean;
  updatedAt?: string;
  /** Réglages précédents (5 au plus, le plus récent en premier) pour les restaurer. */
  history?: Omit<CardDesign, "history">[];
}

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : undefined);
const one = <T extends string>(list: readonly T[], v: unknown): T | undefined => (list as readonly string[]).includes(v as string) ? (v as T) : undefined;
const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);
const clean = <T extends object>(o: T): T | undefined => {
  const out = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
  return Object.keys(out).length ? out : undefined;
};

function parseTypo(v: unknown): CardTypo | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  return clean<CardTypo>({
    name: one(CARD_FONTS, o.name), title: one(CARD_FONTS, o.title), size: num(o.size, 0.7, 1.3), color: hex(o.color),
    align: one(ALIGNS, o.align), tracking: num(o.tracking, -4, 16),
    outline: typeof o.outline === "boolean" ? o.outline : undefined, shadow: typeof o.shadow === "boolean" ? o.shadow : undefined,
  });
}

function parseOne(v: unknown, withHistory: boolean): CardDesign | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const focus = o.focus && typeof o.focus === "object" ? (() => {
    const f = o.focus as Record<string, unknown>;
    const x = num(f.x, 0, 100), y = num(f.y, 0, 100);
    return x !== undefined && y !== undefined ? { x: Math.round(x), y: Math.round(y) } : undefined;
  })() : undefined;
  const show = o.show && typeof o.show === "object" && !Array.isArray(o.show)
    ? clean(Object.fromEntries(VISIBLE_KEYS.map((k) => [k, typeof (o.show as Record<string, unknown>)[k] === "boolean" ? (o.show as Record<string, boolean>)[k] : undefined])) as Partial<Record<VisibleKey, boolean>>)
    : undefined;
  const history = withHistory && Array.isArray(o.history)
    ? o.history.slice(0, 5).map((h) => parseOne(h, false)).filter((h): h is CardDesign => !!h)
    : undefined;
  const updatedAt = typeof o.updatedAt === "string" && !Number.isNaN(Date.parse(o.updatedAt)) && o.updatedAt.length <= 40 ? o.updatedAt : undefined;
  return clean<CardDesign>({
    color: hex(o.color), motif: one(["points", "vitesse", "trame", "rayons"] as const, o.motif),
    family: one(ART_FAMILIES, o.family), edition: one(CARD_EDITIONS, o.edition), composition: one(COMPOSITIONS, o.composition),
    secondary: hex(o.secondary), background: one(BACKGROUNDS, o.background), bgColor: hex(o.bgColor),
    texture: one(CARD_TEXTURES, o.texture), frame: one(FRAMES, o.frame), ornament: one(ORNAMENTS, o.ornament),
    effect: one(EFFECTS, o.effect), intensity: num(o.intensity, 0, 3), focus, zoom: num(o.zoom, 1, 2),
    typo: parseTypo(o.typo), show, locked: o.locked === true ? true : undefined, updatedAt,
    history: history?.length ? history : undefined,
  });
}

/** Valide extras.card : toute valeur invalide est ignorée, jamais devinée. */
export function parseCardDesign(v: unknown): CardDesign | undefined {
  return parseOne(v, true);
}

/** Vrai si l'administrateur a réglé quelque chose (hors historique). */
export function hasCardSettings(d: CardDesign | undefined): boolean {
  if (!d) return false;
  const { history: _h, updatedAt: _u, ...rest } = d;
  return Object.keys(rest).length > 0;
}

/** Nouveaux réglages : l'état précédent part dans l'historique (5 au plus). */
export function withHistory(prev: CardDesign | undefined, next: Omit<CardDesign, "history" | "updatedAt">, now = new Date()): CardDesign {
  const history = [...(prev?.history ?? [])];
  if (prev && hasCardSettings(prev)) {
    const { history: _h, ...snap } = prev;
    history.unshift(snap);
  }
  return { ...next, updatedAt: now.toISOString(), ...(history.length ? { history: history.slice(0, 5) } : {}) };
}

/* ----------------------------------------------------------------------------------------- */
/* Familles artistiques : réglages par défaut                                                 */
/* ----------------------------------------------------------------------------------------- */

export interface FamilyStyle {
  composition: Composition;
  background: CardBackground;
  texture: CardTexture;
  frame: CardFrame;
  ornament: CardOrnament;
  effect: CardEffect;
  name: CardFont;
  title: CardFont;
  align: CardAlign;
  /** Interlettrage par défaut du nom. */
  tracking: number;
  /** Couleur de fond de base (mélangée à la couleur du membre). */
  base: "encre" | "papier" | "nuit";
}

export const FAMILY_STYLE: Record<ArtFamily, FamilyStyle> = {
  ninja: { composition: "diagonale", background: "partage", texture: "papier", frame: "trait", ornament: "nuages", effect: "vitesse", name: "kaushan", title: "barlow", align: "left", tracking: 0, base: "encre" },
  spirituel: { composition: "arche", background: "rayonnant", texture: "papier", frame: "ornement", ornament: "cercle", effect: "rayons", name: "cormorant", title: "cinzel", align: "center", tracking: 2, base: "nuit" },
  magique: { composition: "arche", background: "rayonnant", texture: "grain", frame: "ornement", ornament: "cercle", effect: "eclats", name: "cinzel", title: "cormorant", align: "center", tracking: 1, base: "nuit" },
  energetique: { composition: "affiche", background: "rayonnant", texture: "aucune", frame: "trait", ornament: "eclairs", effect: "rayons", name: "anton", title: "barlow", align: "left", tracking: 1, base: "encre" },
  alchimique: { composition: "arche", background: "degrade", texture: "papier", frame: "double", ornament: "engrenages", effect: "aucun", name: "fell", title: "cinzel", align: "center", tracking: 1, base: "encre" },
  celeste: { composition: "arche", background: "degrade", texture: "grain", frame: "metal", ornament: "etoiles", effect: "eclats", name: "cinzel", title: "cormorant", align: "center", tracking: 4, base: "nuit" },
  cyberpunk: { composition: "cadre", background: "uni", texture: "lignes", frame: "neon", ornament: "aucun", effect: "grille", name: "audiowide", title: "orbitron", align: "left", tracking: 2, base: "nuit" },
  manga: { composition: "diagonale", background: "uni", texture: "trame", frame: "trait", ornament: "aucun", effect: "vitesse", name: "dela", title: "barlow", align: "left", tracking: 0, base: "papier" },
  fantastique: { composition: "arche", background: "degrade", texture: "grain", frame: "ornement", ornament: "feuilles", effect: "eclats", name: "medieval", title: "cinzel", align: "center", tracking: 1, base: "nuit" },
  urbain: { composition: "affiche", background: "partage", texture: "grain", frame: "trait", ornament: "aucun", effect: "aucun", name: "bebas", title: "barlow", align: "left", tracking: 3, base: "encre" },
  gothique: { composition: "arche", background: "uni", texture: "grain", frame: "double", ornament: "aucun", effect: "aucun", name: "fraktur", title: "cormorant", align: "center", tracking: 0, base: "nuit" },
  sportif: { composition: "cadre", background: "partage", texture: "aucune", frame: "double", ornament: "aucun", effect: "vitesse", name: "anton", title: "bebas", align: "left", tracking: 1, base: "encre" },
  oceanique: { composition: "affiche", background: "degrade", texture: "aucune", frame: "trait", ornament: "vagues", effect: "aucun", name: "playfair", title: "bebas", align: "left", tracking: 0, base: "nuit" },
  nature: { composition: "editorial", background: "uni", texture: "papier", frame: "trait", ornament: "feuilles", effect: "aucun", name: "cormorant", title: "caveat", align: "left", tracking: 0, base: "papier" },
  comique: { composition: "diagonale", background: "rayonnant", texture: "trame", frame: "trait", ornament: "aucun", effect: "eclats", name: "bangers", title: "bangers", align: "center", tracking: 2, base: "papier" },
  cinematographique: { composition: "cinema", background: "uni", texture: "grain", frame: "aucun", ornament: "aucun", effect: "aucun", name: "bebas", title: "barlow", align: "center", tracking: 10, base: "encre" },
};

/** Ambiance du thème personnel (choisie par l'administrateur) vers une famille artistique. */
export const AMBIANCE_FAMILY: Record<string, ArtFamily> = {
  flammes: "energetique", glace: "oceanique", foudre: "energetique", energie: "energetique", lumiere: "celeste",
  tenebres: "gothique", nature: "nature", ocean: "oceanique", vent: "ninja", espace: "celeste", celeste: "celeste",
  spirituel: "spirituel", magie: "magique", cyberpunk: "cyberpunk", urbain: "urbain", encre: "ninja", manga: "manga",
  fantastique: "fantastique", cristaux: "magique", aura: "spirituel", martial: "sportif",
};

function hsl(hexColor: string): [number, number, number] {
  const n = parseInt(hexColor.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Familles compatibles avec la couleur dominante du portrait anime. */
export function paletteFamilies(color: string): ArtFamily[] {
  const [h, s, l] = hsl(color);
  if (s < 0.18 || l < 0.12) return ["cinematographique", "gothique", "manga", "urbain"];
  if (h < 40 || h >= 345) return ["energetique", "sportif", "manga", "comique"];
  if (h < 70) return ["alchimique", "comique", "urbain", "energetique"];
  if (h < 170) return ["nature", "ninja", "alchimique", "fantastique"];
  if (h < 250) return ["oceanique", "celeste", "cyberpunk", "cinematographique"];
  if (h < 300) return ["magique", "gothique", "cyberpunk", "spirituel"];
  return ["magique", "comique", "fantastique", "urbain"];
}

/** Petit hachage stable (FNV-1a) : deux membres au même portrait dominant ne tombent pas sur la même famille. */
export function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export type FamilySource = "admin" | "theme" | "portrait" | "defaut";

/** Famille d'un membre : réglage de l'admin, ambiance de son thème, puis couleur de son portrait anime. */
export function familyFor(input: { id: number; design?: CardDesign; ambiance?: string | null; portraitColor?: string | null; portrait?: string | null }): { family: ArtFamily; source: FamilySource } {
  if (input.design?.family) return { family: input.design.family, source: "admin" };
  const amb = input.ambiance ? AMBIANCE_FAMILY[input.ambiance] : undefined;
  if (amb) return { family: amb, source: "theme" };
  if (input.portraitColor && HEX.test(input.portraitColor)) {
    const list = paletteFamilies(input.portraitColor);
    return { family: list[seedOf(`${input.id}:${input.portrait ?? ""}`) % list.length], source: "portrait" };
  }
  return { family: "manga", source: "defaut" };
}

export interface ResolvedCardDesign extends FamilyStyle {
  family: ArtFamily;
  familySource: FamilySource;
  edition: CardEdition;
  primary: string;
  secondary: string;
  bgColor: string | null;
  intensity: number;
  focus: { x: number; y: number } | null;
  zoom: number;
  size: number;
  typoColor: string | null;
  outline: boolean;
  shadow: boolean;
  show: Record<VisibleKey, boolean>;
}

const DEFAULT_SHOW: Record<VisibleKey, boolean> = {
  name: true, number: true, character: true, universe: true, rank: true, emblem: true, stats: true,
  powers: true, special: false, awards: true, quote: false, logo: true,
};

/** Réglages finaux : admin > famille. Les couleurs viennent de l'appelant (thème personnel, portrait, grade). */
export function resolveCardDesign(design: CardDesign | undefined, ctx: { id: number; ambiance?: string | null; portraitColor?: string | null; portrait?: string | null; primary: string; secondary: string }, edition?: CardEdition): ResolvedCardDesign {
  const d = design ?? {};
  const { family, source } = familyFor({ id: ctx.id, design: d, ambiance: ctx.ambiance, portraitColor: ctx.portraitColor, portrait: ctx.portrait });
  const f = FAMILY_STYLE[family];
  const t = d.typo ?? {};
  return {
    ...f,
    family, familySource: source,
    edition: edition ?? d.edition ?? "original",
    composition: d.composition ?? f.composition,
    background: d.background ?? f.background,
    texture: d.texture ?? f.texture,
    frame: d.frame ?? f.frame,
    ornament: d.ornament ?? f.ornament,
    effect: d.effect ?? f.effect,
    name: t.name ?? f.name,
    title: t.title ?? f.title,
    align: t.align ?? f.align,
    tracking: t.tracking ?? f.tracking,
    primary: d.color ?? ctx.primary,
    secondary: d.secondary ?? ctx.secondary,
    bgColor: d.bgColor ?? null,
    intensity: d.intensity ?? 2,
    focus: d.focus ?? null,
    zoom: d.zoom ?? 1,
    size: t.size ?? 1,
    typoColor: t.color ?? null,
    outline: t.outline ?? family === "comique",
    shadow: t.shadow ?? true,
    show: { ...DEFAULT_SHOW, ...(d.show ?? {}) },
  };
}

/** Éditions possibles pour un membre, avec la raison quand une édition est indisponible. */
export function editionAvailability(m: { birthday?: string | null; awardsCount: number }): Record<CardEdition, string | null> {
  return {
    original: null, gravure: null, signature: null, manga: null, cinematique: null, collector: null,
    anniversaire: m.birthday?.trim() ? null : "Date d'anniversaire non renseignée sur la fiche.",
    awards: m.awardsCount > 0 ? null : "Aucune distinction officielle sur la fiche.",
  };
}

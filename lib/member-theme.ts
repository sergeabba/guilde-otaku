// Thème personnel d'un membre (fighters.extras.theme), distinct du grade.
// Le grade garde l'emblème, la rareté et les finitions de collection ; le thème
// personnel habille la fiche : couleurs secondaires, fond, ambiance, mouvement.
//
// Couleurs : palette extraite du portrait anime (mise en cache dans extras.theme.auto,
// avec l'adresse du portrait d'origine) ou choisies à la main. Un thème verrouillé
// n'est jamais recalculé quand le portrait change. Rien n'est déduit du personnage
// ou de sa franchise : l'ambiance est un choix de l'administrateur.

export const AMBIANCES = [
  "flammes", "glace", "foudre", "energie", "lumiere", "tenebres", "nature", "ocean", "vent",
  "espace", "celeste", "spirituel", "magie", "cyberpunk", "urbain", "encre", "manga",
  "fantastique", "cristaux", "aura", "martial",
] as const;
export type Ambiance = (typeof AMBIANCES)[number];

export const AMBIANCE_LABEL: Record<Ambiance, string> = {
  flammes: "Flammes", glace: "Glace", foudre: "Foudre", energie: "Énergie", lumiere: "Lumière",
  tenebres: "Ténèbres", nature: "Nature", ocean: "Océan", vent: "Vent", espace: "Espace",
  celeste: "Céleste", spirituel: "Spirituel", magie: "Magie", cyberpunk: "Cyberpunk",
  urbain: "Urbain", encre: "Encre et calligraphie", manga: "Manga classique",
  fantastique: "Fantastique", cristaux: "Cristaux", aura: "Aura", martial: "Combat martial",
};

export const TEXTURES = ["aucune", "grain", "papier", "trame", "toile"] as const;
export type Texture = (typeof TEXTURES)[number];
export const TEXTURE_LABEL: Record<Texture, string> = { aucune: "Aucune", grain: "Grain", papier: "Papier", trame: "Trame manga", toile: "Toile" };

export const MOTIONS = ["vivant", "calme", "fixe"] as const;
export type Motion = (typeof MOTIONS)[number];
export const MOTION_LABEL: Record<Motion, string> = { vivant: "Vivant", calme: "Calme", fixe: "Fixe" };

export const ENTRANCES = ["fondu", "glisse", "eclat", "rideau"] as const;
export type Entrance = (typeof ENTRANCES)[number];
export const ENTRANCE_LABEL: Record<Entrance, string> = { fondu: "Fondu", glisse: "Glissé", eclat: "Éclat", rideau: "Rideau" };

export const TONES = ["sombre", "clair"] as const;
export type Tone = (typeof TONES)[number];

export interface AutoPalette {
  /** Adresse du portrait dont la palette est tirée (détecte un changement de portrait). */
  src: string;
  primary: string;
  secondary: string;
  accent: string;
}

export interface MemberTheme {
  ambiance?: Ambiance;
  primary?: string;
  secondary?: string;
  accent?: string;
  background?: string;
  /** Image d'arrière-plan (stockage de la Guilde). */
  bgImage?: string;
  texture?: Texture;
  /** 0 (discret) à 3 (intense). */
  intensity?: number;
  motion?: Motion;
  entrance?: Entrance;
  tone?: Tone;
  /** Vrai : la palette manuelle n'est jamais remplacée par l'extraction automatique. */
  locked?: boolean;
  auto?: AutoPalette;
}

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim().toLowerCase() : undefined);
const oneOf = <T extends string>(list: readonly T[], v: unknown) => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);

function imageUrl(v: unknown): string | undefined {
  if (typeof v !== "string" || v.length > 600) return undefined;
  if (/^\/[\w./-]+\.(png|jpe?g|webp|avif)$/i.test(v) && !v.includes("..")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && /\.supabase\.(co|in)$/.test(u.hostname) ? u.toString() : undefined;
  } catch { return undefined; }
}

/** Valide extras.theme. Toute valeur invalide est ignorée, jamais devinée. */
export function parseTheme(v: unknown): MemberTheme | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const t: MemberTheme = {
    ambiance: oneOf(AMBIANCES, o.ambiance),
    primary: hex(o.primary), secondary: hex(o.secondary), accent: hex(o.accent), background: hex(o.background),
    bgImage: imageUrl(o.bgImage),
    texture: oneOf(TEXTURES, o.texture),
    intensity: typeof o.intensity === "number" && Number.isFinite(o.intensity) ? Math.min(3, Math.max(0, Math.round(o.intensity))) : undefined,
    motion: oneOf(MOTIONS, o.motion),
    entrance: oneOf(ENTRANCES, o.entrance),
    tone: oneOf(TONES, o.tone),
    locked: o.locked === true ? true : undefined,
  };
  const a = o.auto as Record<string, unknown> | undefined;
  if (a && typeof a === "object") {
    const src = typeof a.src === "string" ? a.src.slice(0, 600) : "";
    const p = hex(a.primary), s = hex(a.secondary), c = hex(a.accent);
    if (src && p && s && c) t.auto = { src, primary: p, secondary: s, accent: c };
  }
  const clean = Object.fromEntries(Object.entries(t).filter(([, x]) => x !== undefined)) as MemberTheme;
  return Object.keys(clean).length ? clean : undefined;
}

// ── Couleurs ─────────────────────────────────────────────────────────────────

type RGB = [number, number, number];
export function hexToRgb(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("")}`;
}
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}
function lum(h: string): number {
  const c = hexToRgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Texte lisible posé sur une couleur pleine. */
export function inkOn(bg: string): string {
  return contrast(bg, "#0d0c10") >= contrast(bg, "#fffdf8") ? "#0d0c10" : "#fffdf8";
}
/** Éclaircit ou fonce une couleur jusqu'à un contraste suffisant sur le fond (texte, liens). */
export function readable(fg: string, bg: string, min = 4.5): string {
  if (contrast(fg, bg) >= min) return fg;
  const toward = lum(bg) < 0.4 ? "#ffffff" : "#000000";
  for (let t = 0.1; t <= 1; t += 0.1) {
    const c = mix(fg, toward, t);
    if (contrast(c, bg) >= min) return c;
  }
  return toward;
}

// ── Résolution ───────────────────────────────────────────────────────────────

export interface ResolvedTheme {
  ambiance: Ambiance | null;
  tone: Tone;
  motion: Motion;
  entrance: Entrance;
  intensity: number;
  texture: Texture;
  bgImage?: string;
  /** D'où viennent les couleurs. */
  source: "manuel" | "portrait" | "grade";
  primary: string;
  secondary: string;
  accent: string;
  /** Variables CSS à poser sur la racine de la fiche. */
  vars: Record<string, string>;
}

/**
 * Thème affiché. Ordre des couleurs : réglage manuel, palette du portrait (si elle
 * correspond au portrait actuel ou si le thème est verrouillé), couleur du grade.
 */
export function resolveTheme(theme: MemberTheme | undefined, rankAccent: string, portrait?: string | null, computed?: AutoPalette | null): ResolvedTheme {
  const t = theme ?? {};
  const stored = t.auto && (t.locked || !portrait || t.auto.src === portrait) ? t.auto : undefined;
  // Palette enregistrée (et à jour, ou verrouillée), sinon celle calculée sur le portrait actuel.
  const auto = stored ?? (computed && (!portrait || computed.src === portrait) ? computed : undefined);
  const fallbackRank = hex(rankAccent) ?? "#c9a84c";
  const primary = t.primary ?? auto?.primary ?? fallbackRank;
  const secondary = t.secondary ?? auto?.secondary ?? mix(primary, "#7a5cff", 0.45);
  const accent = t.accent ?? auto?.accent ?? mix(primary, "#ffffff", 0.35);
  const source = t.primary ? "manuel" : auto ? "portrait" : "grade";
  const tone: Tone = t.tone ?? "sombre";
  const bg = t.background ?? (tone === "clair" ? mix(primary, "#fffdf8", 0.9) : mix(primary, "#0d0c10", 0.88));
  const surface = tone === "clair" ? mix(bg, "#ffffff", 0.55) : mix(bg, "#ffffff", 0.06);
  const text = tone === "clair" ? "#17151c" : "#f4efe4";
  const vars: Record<string, string> = {
    "--mt-primary": primary,
    "--mt-secondary": secondary,
    "--mt-accent": accent,
    "--mt-bg": bg,
    "--mt-surface": surface,
    "--mt-text": text,
    "--mt-on-primary": inkOn(primary),
    "--mt-on-accent": inkOn(accent),
    "--mt-primary-text": readable(primary, bg),
    "--mt-secondary-text": readable(secondary, bg),
    "--mt-accent-text": readable(accent, bg),
    "--mt-glow": mix(accent, bg, 0.35),
    "--mt-int": String(((t.intensity ?? 2) + 1) / 4),
  };
  return {
    ambiance: t.ambiance ?? null, tone, motion: t.motion ?? "vivant", entrance: t.entrance ?? "fondu",
    intensity: t.intensity ?? 2, texture: t.texture ?? "aucune", bgImage: t.bgImage,
    source, primary, secondary, accent, vars,
  };
}

/** Palette du portrait à enregistrer, ou null si elle ne doit pas changer (thème verrouillé). */
export function refreshAuto(theme: MemberTheme | undefined, portrait: string, extracted: Omit<AutoPalette, "src">): MemberTheme | null {
  if (theme?.locked && theme.auto) return null;
  if (theme?.auto?.src === portrait && theme.auto.primary === extracted.primary) return null;
  return { ...(theme ?? {}), auto: { src: portrait, ...extracted } };
}

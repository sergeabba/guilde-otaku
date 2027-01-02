// Options du studio de téléchargement (fiche membre) : partagées entre l'interface et
// /api/card/member. Module pur, importable dans le navigateur.
//
// Toutes les résolutions sont rendues directement à la taille finale par le moteur (jamais une
// petite image agrandie). Les anciennes adresses restent valides : style=planche, format=post,
// phone, wall, wide et hd=1 sont traduits.

import { CARD_EDITIONS, EDITION_LABEL, type CardEdition } from "./card/design";

export const EXPORT_KINDS = ["personnage", "complete", "databook", "planche", "carte"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];
export const KIND_LABEL: Record<ExportKind, string> = {
  personnage: "Personnage Signature", complete: "Personnage Complète", databook: "Databook", planche: "Planche", carte: "Carte",
};
export const KIND_HINT: Record<ExportKind, string> = {
  personnage: "Affiche de présentation façon JRPG : portrait en grand, titre, pouvoirs.",
  complete: "Toutes les informations publiques de la fiche, sur plusieurs pages si besoin.",
  databook: "Le dossier officiel : identité, statistiques, distinctions, sur papier.",
  planche: "La fiche en planche de manga.",
  carte: "La carte de collection, dans l'édition choisie.",
};

export const EXPORT_FORMATS = ["native", "portrait23", "portrait45", "square", "story", "landscape", "wallpaper", "a4"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
export const FORMAT_LABEL: Record<ExportFormat, string> = {
  native: "Format natif", portrait23: "Portrait 2:3", portrait45: "Portrait 4:5", square: "Carré", story: "Story",
  landscape: "Paysage", wallpaper: "Fond d'écran mobile", a4: "A4 impression",
};

export const RESOLUTIONS = ["hd", "2k", "uhd"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];
export const RES_LABEL: Record<Resolution, string> = { hd: "HD", "2k": "2K", uhd: "UHD" };

export const EXPORT_FACES = ["anime", "real", "both"] as const;
export type ExportFace = (typeof EXPORT_FACES)[number];
export const FACE_LABEL: Record<ExportFace, string> = { anime: "Anime", real: "Réel", both: "Les deux" };

export const EXPORT_TYPES = ["jpeg", "png", "pdf"] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];
export const TYPE_LABEL: Record<ExportType, string> = { jpeg: "JPEG", png: "PNG", pdf: "PDF" };

export { CARD_EDITIONS as EXPORT_EDITIONS, EDITION_LABEL };

export interface ExportOptions {
  kind: ExportKind;
  edition: CardEdition;
  format: ExportFormat;
  res: Resolution;
  face: ExportFace;
  type: ExportType;
  /** PNG détouré (coins transparents) : carte, format natif, PNG. */
  alpha: boolean;
}

type Size = [number, number];

/** Ratio natif de chaque représentation (largeur / hauteur de la composition). */
export function nativeRatio(kind: ExportKind, edition: CardEdition): "23" | "45" | "a4" {
  if (kind === "complete" || kind === "databook") return "a4";
  if (kind === "planche" || (kind === "carte" && edition === "gravure")) return "45";
  return "23";
}

const RATIO_SIZES: Record<"23" | "45" | "a4", Partial<Record<Resolution, Size>>> = {
  "23": { hd: [1080, 1620], "2k": [2048, 3072], uhd: [4096, 6144] },
  "45": { hd: [1080, 1350], "2k": [2048, 2560], uhd: [4096, 5120] },
  a4: { hd: [1240, 1754], "2k": [2480, 3508] },
};

const FORMAT_SIZES: Record<Exclude<ExportFormat, "native">, Partial<Record<Resolution, Size>>> = {
  portrait23: RATIO_SIZES["23"],
  portrait45: RATIO_SIZES["45"],
  square: { hd: [1080, 1080], "2k": [2048, 2048] },
  story: { hd: [1080, 1920], "2k": [1440, 2560] },
  landscape: { hd: [1920, 1080], "2k": [2560, 1440] },
  wallpaper: { hd: [1170, 2532], "2k": [1290, 2796] },
  a4: { "2k": [2480, 3508] },
};

/** Formats proposés pour une représentation. */
export function formatsFor(kind: ExportKind): ExportFormat[] {
  if (kind === "complete") return ["native"];
  if (kind === "databook") return ["native", "portrait45", "a4"];
  return ["native", "portrait23", "portrait45", "square", "story", "landscape", "wallpaper", "a4"];
}

/** Résolutions disponibles (l'UHD est réservée aux formats portrait des cartes et affiches). */
export function resolutionsFor(o: Pick<ExportOptions, "kind" | "edition" | "format">): Resolution[] {
  const table = o.format === "native" ? RATIO_SIZES[nativeRatio(o.kind, o.edition)] : FORMAT_SIZES[o.format];
  return RESOLUTIONS.filter((r) => {
    if (!table[r]) return false;
    if (r === "uhd") return (o.kind === "carte" || o.kind === "personnage") && (o.format === "native" || o.format === "portrait23" || o.format === "portrait45");
    return true;
  });
}

export function sizeOf(o: Pick<ExportOptions, "kind" | "edition" | "format" | "res">): Size {
  const table = o.format === "native" ? RATIO_SIZES[nativeRatio(o.kind, o.edition)] : FORMAT_SIZES[o.format];
  return table[o.res] ?? table.hd ?? table["2k"]!;
}

/** Le visuel remplit-il exactement le format (sinon il est posé sur un fond, jamais déformé) ? */
export function fillsFormat(o: Pick<ExportOptions, "kind" | "edition" | "format">): boolean {
  if (o.format === "native") return true;
  const r = nativeRatio(o.kind, o.edition);
  return (o.format === "portrait23" && r === "23") || (o.format === "portrait45" && r === "45") || (o.format === "a4" && r === "a4");
}

/** Taille approximative du fichier (octets), pour l'affichage avant génération. */
export function approxBytes(o: ExportOptions, pages = 1): number {
  const [w, h] = sizeOf(o);
  const px = w * h;
  const per = o.type === "png" ? 1.15 : o.type === "jpeg" ? 0.32 : 0.36;
  return Math.round(px * per * pages);
}

export const formatBytes = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(n / 1000))} Ko`);

const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

const LEGACY_FORMAT: Record<string, ExportFormat> = { post: "portrait45", phone: "wallpaper", wall: "landscape", wide: "landscape" };

export interface ExportHas { anime: boolean; real: boolean; birthday?: boolean; awards?: boolean }

/** Corrige une combinaison incompatible au lieu de l'échouer (et explique le choix dans le studio). */
export function normalizeExport(o: Partial<Record<keyof ExportOptions | "style" | "hd", unknown>>, has: ExportHas): ExportOptions {
  const legacyPlanche = o.style === "planche";
  const kind = legacyPlanche ? "planche" : pick(EXPORT_KINDS, o.kind, "carte");
  let edition = pick(CARD_EDITIONS, o.edition, "original");
  if (edition === "anniversaire" && has.birthday === false) edition = "original";
  if (edition === "awards" && has.awards === false) edition = "original";
  // Ancienne adresse sans édition : la Gravure (publication 4:5 d'origine).
  if (kind === "carte" && o.edition === undefined && (o.format === "post" || o.format === undefined) && o.kind === undefined) edition = "gravure";
  const rawFormat = typeof o.format === "string" && LEGACY_FORMAT[o.format] ? LEGACY_FORMAT[o.format] : o.format;
  let format = pick(EXPORT_FORMATS, rawFormat, kind === "complete" || kind === "databook" ? "native" : "native");
  if (o.format === "post" && kind === "carte" && edition === "gravure") format = "native";
  if (o.format === "post" && kind === "planche") format = "native";
  if (!formatsFor(kind).includes(format)) format = "native";
  let res = pick(RESOLUTIONS, o.res, o.hd === "1" ? "2k" : "hd");
  const allowed = resolutionsFor({ kind, edition, format });
  if (!allowed.includes(res)) res = allowed.includes("2k") && res === "uhd" ? "2k" : allowed[0];
  let type = pick(EXPORT_TYPES, o.type, format === "a4" || kind === "complete" ? "pdf" : "jpeg");
  if (!EXPORT_TYPES.includes(type)) type = "jpeg";
  let face = pick(EXPORT_FACES, o.face, "both");
  if (face === "both" && !(has.anime && has.real)) face = has.anime ? "anime" : "real";
  if (face === "anime" && !has.anime && has.real) face = "real";
  if (face === "real" && !has.real && has.anime) face = "anime";
  const alpha = o.alpha === true || o.alpha === "1" ? kind === "carte" && edition !== "gravure" && format === "native" && type === "png" : false;
  return { kind, edition, format, res, face, type, alpha };
}

/** Raisons pour lesquelles une option est indisponible (affichées dans le studio). */
export function disabledReasons(o: ExportOptions, has: ExportHas): { editions: Partial<Record<CardEdition, string>>; alpha: string | null } {
  return {
    editions: {
      ...(has.birthday === false ? { anniversaire: "Date d'anniversaire non renseignée." } : {}),
      ...(has.awards === false ? { awards: "Aucune distinction officielle." } : {}),
    },
    alpha: o.kind !== "carte" ? "Seulement pour la carte." : o.edition === "gravure" ? "La Gravure a un fond plein." : o.format !== "native" ? "Seulement au format natif." : o.type !== "png" ? "Seulement en PNG." : null,
  };
}

/** Révision du moteur de rendu : à augmenter quand le dessin change, pour ne pas resservir une image en cache. */
export const RENDER_REV = "2";

/** Paramètres d'adresse (complets : l'adresse décrit exactement le fichier). */
export function exportQuery(o: ExportOptions): string {
  const q = new URLSearchParams();
  q.set("kind", o.kind);
  if (o.kind === "carte") q.set("edition", o.edition);
  q.set("format", o.format);
  q.set("res", o.res);
  if (o.face !== "both") q.set("face", o.face);
  q.set("type", o.type);
  if (o.alpha) q.set("alpha", "1");
  return q.toString();
}

export const EXT: Record<ExportType, string> = { jpeg: "jpg", png: "png", pdf: "pdf" };

export function exportFileName(slug: string, o: ExportOptions, ext: string = EXT[o.type]): string {
  const kindPart = { personnage: "personnage-signature", complete: "personnage-complete", databook: "databook", planche: "planche", carte: "carte" }[o.kind];
  const parts = [kindPart, slug || "membre"];
  if (o.kind === "carte") parts.push(o.edition);
  if (o.format !== "native") parts.push(o.format);
  parts.push(o.res);
  if (o.face !== "both") parts.push(o.face === "real" ? "reel" : "anime");
  return `${parts.join("-")}.${ext}`;
}

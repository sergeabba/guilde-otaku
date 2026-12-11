// Options du studio de téléchargement (fiche membre) : partagées entre l'interface et
// /api/card/member. Module pur, importable dans le navigateur.

export const EXPORT_KINDS = ["carte", "planche"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];
export const KIND_LABEL: Record<ExportKind, string> = { carte: "Carte", planche: "Planche" };

export const EXPORT_FORMATS = ["post", "square", "story", "phone", "wall", "a4"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
export const FORMAT_LABEL: Record<ExportFormat, string> = { post: "Post portrait", square: "Post carré", story: "Story", phone: "Fond mobile", wall: "Fond ordinateur", a4: "A4" };
export const FORMAT_DIM: Record<ExportFormat, string> = { post: "1080 × 1350", square: "1080 × 1080", story: "1080 × 1920", phone: "1170 × 2532", wall: "1920 × 1080", a4: "Impression" };
/** Formats où la carte est posée sur un fond (dimensions finales en pixels). */
export const FRAMED: Partial<Record<ExportFormat, [number, number]>> = { square: [1080, 1080], story: [1080, 1920], phone: [1170, 2532], wall: [1920, 1080] };

export const EXPORT_FACES = ["anime", "real", "both"] as const;
export type ExportFace = (typeof EXPORT_FACES)[number];
export const FACE_LABEL: Record<ExportFace, string> = { anime: "Anime", real: "Réel", both: "Les deux" };

export const EXPORT_TYPES = ["jpeg", "png", "pdf"] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];
export const TYPE_LABEL: Record<ExportType, string> = { jpeg: "JPEG", png: "PNG", pdf: "PDF" };

export interface ExportOptions { kind: ExportKind; format: ExportFormat; face: ExportFace; type: ExportType }

const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

/** Type par défaut d'un format (absent de l'adresse) : PDF en A4, JPEG ailleurs. */
export const defaultType = (f: ExportFormat): ExportType => (f === "a4" ? "pdf" : "jpeg");

/** Types de fichier possibles pour un format : le PDF n'existe qu'en A4 (impression). */
export const typesFor = (f: ExportFormat): ExportType[] => (f === "a4" ? ["pdf", "png", "jpeg"] : ["jpeg", "png"]);

/**
 * Corrige une combinaison incompatible au lieu de l'échouer : format inconnu (« wide », ancien
 * nom du paysage, devient « wall »), PDF hors A4, visage absent du membre.
 */
export function normalizeExport(o: Partial<Record<keyof ExportOptions, unknown>>, has: { anime: boolean; real: boolean }): ExportOptions {
  const kind = pick(EXPORT_KINDS, o.kind, "carte");
  const format = o.format === "wide" ? "wall" : pick(EXPORT_FORMATS, o.format, "post");
  let type = pick(EXPORT_TYPES, o.type, defaultType(format));
  if (!typesFor(format).includes(type)) type = typesFor(format)[0];
  let face = pick(EXPORT_FACES, o.face, "both");
  if (face === "both" && !(has.anime && has.real)) face = has.anime ? "anime" : "real";
  if (face === "anime" && !has.anime && has.real) face = "real";
  if (face === "real" && !has.real && has.anime) face = "anime";
  return { kind, format, face, type };
}

/** Paramètres d'adresse : rien n'est ajouté pour les valeurs par défaut (adresses de partage inchangées). */
export function exportQuery(o: ExportOptions): string {
  const q = new URLSearchParams();
  if (o.kind === "planche") q.set("style", "planche");
  if (o.format !== "post") q.set("format", o.format);
  if (o.face !== "both") q.set("face", o.face);
  if (o.type !== defaultType(o.format)) q.set("type", o.type);
  return q.toString();
}

export const EXT: Record<ExportType, string> = { jpeg: "jpg", png: "png", pdf: "pdf" };

export function exportFileName(slug: string, o: ExportOptions): string {
  const parts = [o.kind === "planche" ? "planche" : "carte", "otaku", slug || "membre"];
  if (o.format !== "post") parts.push(o.format);
  if (o.face !== "both") parts.push(o.face === "real" ? "reel" : "anime");
  return `${parts.join("-")}.${EXT[o.type]}`;
}

// Options du studio de téléchargement, partagées entre l'interface et la route d'export.
// Module sans dépendance serveur : importable dans le navigateur.

export const EXPORT_KINDS = ["carte", "perso", "fiche", "planche"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];
export const KIND_LABEL: Record<ExportKind, string> = { carte: "Carte de collection", perso: "Personnage", fiche: "Fiche", planche: "Planche" };
export const KIND_HINT: Record<ExportKind, string> = { carte: "Carte collector du grade", perso: "Écran de statut JRPG", fiche: "Dossier officiel de mage", planche: "Page de manga" };

export const EXPORT_FORMATS = ["post", "story", "wall", "a4"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
export const FORMAT_SIZE: Record<ExportFormat, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
  wall: { w: 1920, h: 1080 },
  // A4 portrait à 150 ppp (1240 × 1754) : rendu ×2 pour l'impression (300 ppp).
  a4: { w: 1240, h: 1754 },
};
export const FORMAT_LABEL: Record<ExportFormat, string> = { post: "Publication", story: "Story", wall: "Wallpaper", a4: "PDF A4" };
export const FORMAT_DIM: Record<ExportFormat, string> = { post: "1080 × 1350", story: "1080 × 1920", wall: "1920 × 1080", a4: "210 × 297 mm" };

/** Formats proposés pour chaque représentation (le reste est désactivé dans le studio). */
export const KIND_FORMATS: Record<ExportKind, ExportFormat[]> = {
  carte: ["post", "story", "a4"],
  perso: ["post", "story", "wall"],
  fiche: ["post", "story", "a4"],
  planche: ["post", "story", "a4"],
};
export const FORMAT_REASON: Partial<Record<`${ExportKind}:${ExportFormat}`, string>> = {
  "carte:wall": "Une carte de collection se tient à la verticale.",
  "perso:a4": "L'écran de statut est pensé pour un écran, pas pour l'impression.",
  "fiche:wall": "Un dossier se lit à la verticale.",
  "planche:wall": "Une page de manga se lit à la verticale.",
};

export const EXPORT_FACES = ["anime", "reel", "both"] as const;
export type ExportFace = (typeof EXPORT_FACES)[number];
export const FACE_LABEL: Record<ExportFace, string> = { anime: "Anime", reel: "Réel", both: "Les deux" };

export const EXPORT_TYPES = ["png", "jpeg", "pdf"] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];

export interface ExportOptions { kind: ExportKind; format: ExportFormat; face: ExportFace; scale: 1 | 2; type: ExportType; page?: number }

/** Corrige une combinaison incompatible au lieu de l'échouer (format, type, visage). */
export function normalizeOptions(o: Partial<ExportOptions>, has: { anime: boolean; reel: boolean }): ExportOptions {
  const kind: ExportKind = EXPORT_KINDS.includes(o.kind as ExportKind) ? (o.kind as ExportKind) : "carte";
  let format: ExportFormat = EXPORT_FORMATS.includes(o.format as ExportFormat) ? (o.format as ExportFormat) : "post";
  if (!KIND_FORMATS[kind].includes(format)) format = KIND_FORMATS[kind][0];
  let type: ExportType = EXPORT_TYPES.includes(o.type as ExportType) ? (o.type as ExportType) : "png";
  if (format === "a4" && type === "jpeg") type = "pdf";
  if (format !== "a4" && type === "pdf") type = "png";
  let face: ExportFace = EXPORT_FACES.includes(o.face as ExportFace) ? (o.face as ExportFace) : "anime";
  if (face === "both" && !(has.anime && has.reel)) face = has.anime ? "anime" : "reel";
  if (face === "anime" && !has.anime && has.reel) face = "reel";
  if (face === "reel" && !has.reel && has.anime) face = "anime";
  const scale = o.scale === 2 || format === "a4" ? 2 : 1;
  const page = o.page && o.page > 0 ? Math.floor(o.page) : undefined;
  return { kind, format, face, scale, type, page };
}

/** Adresse du fichier généré (aperçu : PNG ×1 d'une page). */
export function exportUrl(id: number, o: ExportOptions, download = false): string {
  const q = new URLSearchParams({ id: String(id), kind: o.kind, format: o.format, face: o.face, scale: String(o.scale), type: o.type });
  if (o.page) q.set("page", String(o.page));
  if (download) q.set("download", "1");
  return `/api/export/member?${q}`;
}

export function exportFileName(name: string, o: ExportOptions): string {
  const slug = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "membre";
  const ext = o.type === "jpeg" ? "jpg" : o.type;
  const fmt = o.format === "a4" ? "a4" : FORMAT_SIZE[o.format].w * o.scale + "x" + FORMAT_SIZE[o.format].h * o.scale;
  return `${o.kind}-${slug}-${o.face}-${fmt}${o.page ? `-p${o.page}` : ""}.${ext}`;
}

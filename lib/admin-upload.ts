// Règles d'envoi des portraits (partagées entre la route serveur et les tests).

export const UPLOAD_BUCKET = "guilde-images";

export const UPLOAD_KINDS = {
  photo: { field: "photo", media: "image" },
  anime: { field: "animechar", media: "image" },
  photovideo: { field: "photovideo", media: "video" },
  animevideo: { field: "animevideo", media: "video" },
  // Affiches et visuels (Awards, événements de l'accueil) : pas rattachés à un membre.
  visuel: { field: "visuel", media: "image" },
  // Musiques importées (thèmes, OST, bibliothèque) : dossier audio/, jamais rattachées à une ligne.
  audio: { field: "audio", media: "audio" },
  // Notes vocales des Awards : dossier awards-voices/, servies via contrôle d'accès serveur.
  voice: { field: "voice", media: "audio" },
} as const;

export type UploadKind = keyof typeof UPLOAD_KINDS;

const TYPES: Record<string, { ext: string; media: "image" | "video" | "audio" }> = {
  "image/jpeg": { ext: "jpg", media: "image" },
  "image/png": { ext: "png", media: "image" },
  "image/webp": { ext: "webp", media: "image" },
  "image/avif": { ext: "avif", media: "image" },
  "video/mp4": { ext: "mp4", media: "video" },
  "video/webm": { ext: "webm", media: "video" },
  "video/quicktime": { ext: "mov", media: "video" },
  // Audio : formats lus par Safari iOS et Chrome (le WAV est accepté mais lourd).
  "audio/mpeg": { ext: "mp3", media: "audio" },
  "audio/mp3": { ext: "mp3", media: "audio" },
  "audio/mp4": { ext: "m4a", media: "audio" },
  "audio/x-m4a": { ext: "m4a", media: "audio" },
  "audio/aac": { ext: "aac", media: "audio" },
  "audio/ogg": { ext: "ogg", media: "audio" },
  "audio/opus": { ext: "opus", media: "audio" },
  "audio/wav": { ext: "wav", media: "audio" },
  "audio/x-wav": { ext: "wav", media: "audio" },
  "audio/webm": { ext: "webm", media: "audio" },
};

export const MAX_BYTES = { image: 8 * 1024 * 1024, video: 50 * 1024 * 1024, audio: 20 * 1024 * 1024 } as const;

export function slugify(name: string): string {
  return name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "membre";
}

/**
 * Chemin de stockage d'un nouveau portrait. Le nom contient l'horodatage :
 * remplacer une photo crée un nouveau fichier (nouvelle URL, pas de cache périmé)
 * et l'ancien fichier reste dans le stockage (aucune perte).
 */
export function planUpload(input: { kind: unknown; contentType: unknown; size: unknown; memberId: unknown; memberName: unknown }, now = Date.now()):
  { path: string; field: string } | { error: string } {
  const kind = input.kind as UploadKind;
  if (typeof input.kind !== "string" || !Object.hasOwn(UPLOAD_KINDS, kind)) return { error: "type de portrait inconnu" };
  const mime = typeof input.contentType === "string" ? input.contentType.split(";")[0].trim().toLowerCase() : "";
  const type = mime ? TYPES[mime] : undefined;
  if (!type) return { error: kind === "audio" || kind === "voice" ? "format audio non pris en charge (mp3, m4a, aac, ogg, opus, wav, webm)" : "format non pris en charge (jpg, png, webp, avif, mp4, webm, mov)" };
  const want = UPLOAD_KINDS[kind].media;
  if (type.media !== want) return { error: want === "audio" ? "ce fichier n'est pas un fichier audio" : type.media === "video" ? "une vidéo n'est pas une image" : type.media === "audio" ? "un fichier audio n'est pas une image" : "une image n'est pas une vidéo" };
  if (typeof input.size !== "number" || !(input.size > 0)) return { error: "fichier vide" };
  if (input.size > MAX_BYTES[type.media]) return { error: `fichier trop lourd (${MAX_BYTES[type.media] / 1024 / 1024} Mo max)` };
  const name = typeof input.memberName === "string" ? input.memberName : "";
  if (kind === "audio") return { path: `audio/${slugify(name || "musique")}_${now.toString(36)}.${type.ext}`, field: "audio" };
  if (kind === "voice") return { path: `awards-voices/${slugify(name || "note_vocale")}_${now.toString(36)}.${type.ext}`, field: "voice" };
  if (kind === "visuel") return { path: `visuels/${slugify(name || "visuel")}_${now.toString(36)}.${type.ext}`, field: "visuel" };
  if (typeof input.memberId !== "number" || !Number.isSafeInteger(input.memberId) || input.memberId <= 0) return { error: "membre invalide" };
  return {
    path: `fighters/${slugify(name)}_${input.memberId}_${kind}_${now.toString(36)}.${type.ext}`,
    field: UPLOAD_KINDS[kind].field,
  };
}

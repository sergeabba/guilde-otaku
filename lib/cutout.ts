// Détourages des portraits anime (scripts/make-cutouts.py, lib/cutouts.json). Module serveur :
// le manifeste n'est envoyé au navigateur que pour les portraits réellement affichés.
import cutouts from "./cutouts.json";

export interface Cutout { src: string; w: number; h: number; box: [number, number, number, number]; edge?: number }

const CUT = cutouts as unknown as Record<string, Cutout>;

/** Détourages écartés après contrôle visuel un par un (planche sur fond magenta, déc. 2026) :
 *  fond d'origine conservé (chaise, ring, aplat, tache), image vide, ou texte japonais dans
 *  l'image. Ces membres retombent sur leur portrait entier, présenté en tableau encadré. */
const REJECTED = ["roys_anime", "gomes_anime", "oxance_anime", "remy_anime", "bruni_anime", "fenela_anime", "neverhood_anime", "grace_38_anime", "lune_anime"];

/** Détourage du portrait anime, écarté s'il reste opaque sur les bords (fond mal retiré)
 *  ou s'il figure dans la liste des rejets visuels. */
export function cutoutFor(anime: string | null | undefined): Cutout | null {
  const c = anime ? CUT[anime] : undefined;
  if (!c || !anime || REJECTED.some((r) => anime.includes(r))) return null;
  return (c.edge ?? 0) <= 0.55 ? c : null;
}

// Chargement côté serveur de la liste d'archives enregistrée dans l'administration
// (site_settings, clé « awards-archive »). Sans table ou sans enregistrement : liste du code.
import { unstable_cache } from "next/cache";
import { readSetting } from "../site-settings";
import { ARCHIVE_KEY, ARCHIVE_TAG, parseArchive, setArchive, setArchiveReadFailed } from "./archive-source";
import type { ArchiveEntry } from "../../data/awards-archive";

// Une erreur de lecture est propagée (jamais mise en cache comme « pas de liste ») : la page
// sait alors qu'elle n'affiche peut-être pas la liste à jour et le signale.
async function readSaved(): Promise<ArchiveEntry[] | null> {
  const s = await readSetting(ARCHIVE_KEY);
  const list = s.value?.entries;
  if (!Array.isArray(list)) return null;
  const p = parseArchive(list);
  // Une liste enregistrée devenue invalide n'est jamais appliquée à moitié.
  return p.errors.length ? null : p.entries;
}

const cached = unstable_cache(readSaved, ["awards-archive-v1"], { revalidate: 300, tags: [ARCHIVE_TAG] });

/** Applique la liste enregistrée (ou celle du code) avant tout calcul de palmarès. */
export async function primeArchive(): Promise<void> {
  try {
    setArchive(await cached());
    setArchiveReadFailed(false);
  } catch (err) {
    console.error("[awards/archive] lecture impossible :", (err as Error).message);
    // On garde la dernière liste lue avec succès par cette instance (ou celle du code) et on le dit.
    setArchiveReadFailed(true);
  }
}

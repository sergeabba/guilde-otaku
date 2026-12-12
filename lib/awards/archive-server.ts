// Chargement côté serveur de la liste d'archives enregistrée dans l'administration
// (site_settings, clé « awards-archive »). Sans table ou sans enregistrement : liste du code.
import { unstable_cache } from "next/cache";
import { readSetting } from "../site-settings";
import { ARCHIVE_KEY, ARCHIVE_TAG, parseArchive, setArchive } from "./archive-source";
import type { ArchiveEntry } from "../../data/awards-archive";

async function readSaved(): Promise<ArchiveEntry[] | null> {
  try {
    const s = await readSetting(ARCHIVE_KEY);
    const list = s.value?.entries;
    if (!Array.isArray(list)) return null;
    const p = parseArchive(list);
    // Une liste enregistrée devenue invalide n'est jamais appliquée à moitié.
    return p.errors.length ? null : p.entries;
  } catch {
    return null;
  }
}

const cached = unstable_cache(readSaved, ["awards-archive-v1"], { revalidate: 300, tags: [ARCHIVE_TAG] });

/** Applique la liste enregistrée (ou celle du code) avant tout calcul de palmarès. */
export async function primeArchive(): Promise<void> {
  setArchive(await cached().catch(() => null));
}

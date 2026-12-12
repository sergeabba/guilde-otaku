// Côté navigateur : reçoit une fois par visite la liste d'archives active du serveur.
import { setArchive } from "./archive-source";
import type { ArchiveEntry } from "../../data/awards-archive";

let pending: Promise<void> | null = null;

export function primeArchiveClient(): Promise<void> {
  pending ??= fetch("/api/awards/archive", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { custom?: boolean; entries?: ArchiveEntry[] } | null) => { if (d?.custom && Array.isArray(d.entries)) setArchive(d.entries); })
    .catch(() => undefined);
  return pending;
}

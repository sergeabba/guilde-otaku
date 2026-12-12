import { NextResponse } from "next/server";
import { primeArchive } from "../../../../lib/awards/archive-server";
import { archiveIsCustom, archiveReadFailed, getArchive } from "../../../../lib/awards/archive-source";

// Archives officielles actives (données déjà publiques sur /awards et les fiches).
// Le navigateur s'en sert pour calculer les palmarès avec la même liste que le serveur.
export const dynamic = "force-dynamic";

export async function GET() {
  await primeArchive();
  const custom = archiveIsCustom();
  const stale = archiveReadFailed();
  // Lecture en échec : on le dit et on ne met rien en cache partagé.
  return NextResponse.json({ custom, stale, entries: custom ? getArchive() : [] }, { headers: { "Cache-Control": stale ? "no-store" : "public, max-age=60, s-maxage=300" } });
}

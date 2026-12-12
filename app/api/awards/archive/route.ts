import { NextResponse } from "next/server";
import { primeArchive } from "../../../../lib/awards/archive-server";
import { archiveIsCustom, getArchive } from "../../../../lib/awards/archive-source";

// Archives officielles actives (données déjà publiques sur /awards et les fiches).
// Le navigateur s'en sert pour calculer les palmarès avec la même liste que le serveur.
export const dynamic = "force-dynamic";

export async function GET() {
  await primeArchive();
  const custom = archiveIsCustom();
  return NextResponse.json({ custom, entries: custom ? getArchive() : [] }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}

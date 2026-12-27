import { createPerformanceCache } from "../../../../lib/awards/performance-cache";
import { NextRequest, NextResponse } from "next/server";
import { clientIp, limited } from "../../../../lib/awards/rate";
import { readVoterSession, VOTER_COOKIE } from "../../../../lib/awards/secrets";
import { searchVoterWorks, VoterWorkSearchError } from "../../../../lib/awards/works-search";

// Recherche dynamique Anime/Manga réservée aux votants connectés (n'expose aucune route admin).
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

const cachedWorks =
  createPerformanceCache<Awaited<ReturnType<typeof searchVoterWorks>>>(
    120000,
    150,
  );

export async function GET(req: NextRequest) {
  const s = readVoterSession(req.cookies.get(VOTER_COOKIE)?.value);
  if (!s) return NextResponse.json({ error: "Session de vote requise." }, { status: 401, headers: NO_STORE });

  const ip = clientIp(req.headers);
  if (limited(`aw-works:${s.voterId}`, 45, 60_000) || limited(`aw-works-ip:${ip}`, 90, 60_000)) {
    return NextResponse.json({ error: "Trop de recherches d'un coup. Réessaie dans quelques secondes." }, { status: 429, headers: NO_STORE });
  }

  const sp = req.nextUrl.searchParams;
  const q = sp.get("q") ?? "";
  const rawKind = (sp.get("kind") ?? "").toUpperCase();
  const kind = rawKind === "MANGA" ? "MANGA" : rawKind === "ANIME" ? "ANIME" : null;
  if (!kind) return NextResponse.json({ error: "Type d'œuvre manquant (ANIME ou MANGA)." }, { status: 400, headers: NO_STORE });

  try {
    const out = q.trim().length >= 2 && q.length <= 120
      ? await cachedWorks(
          JSON.stringify([kind, q.trim().toLowerCase()]),
          () => searchVoterWorks(q, kind),
        )
      : await searchVoterWorks(q, kind);
    return NextResponse.json(out, { headers: NO_STORE });
  } catch (err) {
    const e = err instanceof VoterWorkSearchError ? err : new VoterWorkSearchError("Service de recherche indisponible : utilise la saisie manuelle.", 503);
    return NextResponse.json({ error: e.message }, { status: e.status, headers: NO_STORE });
  }
}

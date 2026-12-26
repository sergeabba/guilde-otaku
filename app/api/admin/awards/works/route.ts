import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../../lib/auth";
import { clientIp, limited } from "../../../../../lib/awards/rate";
import { searchVoterWorks, VoterWorkSearchError } from "../../../../../lib/awards/works-search";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;

  const ip = clientIp(req.headers);
  if (limited(`aw-simulation-works:${ip}`, 45, 60000)) {
    return NextResponse.json(
      { error: "Trop de recherches. Réessaie dans quelques instants." },
      { status: 429, headers }
    );
  }

  const q = req.nextUrl.searchParams.get("q") ?? "";
  const kind = req.nextUrl.searchParams.get("kind");

  if (kind !== "ANIME" && kind !== "MANGA") {
    return NextResponse.json(
      { error: "Type d'œuvre invalide." },
      { status: 400, headers }
    );
  }

  try {
    return NextResponse.json(await searchVoterWorks(q, kind), { headers });
  } catch (error) {
    const e = error instanceof VoterWorkSearchError
      ? error
      : new VoterWorkSearchError("Catalogue indisponible.", 503);
    return NextResponse.json(
      { error: e.message },
      { status: e.status, headers }
    );
  }
}

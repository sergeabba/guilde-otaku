import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import { readSetting, writeSetting } from "../../../../lib/site-settings";
import { LIBRARY_KEY, parseLibrary } from "../../../../lib/music-library";

const NO_STORE = { "Cache-Control": "no-store" };

// Bibliothèque musicale (admin seulement). Sans la table site_settings, la lecture
// répond available: false et l'écran garde une copie locale.
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const s = await readSetting(LIBRARY_KEY);
    return NextResponse.json({ available: s.available, tracks: parseLibrary(s.value), updatedAt: s.updatedAt }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/music-library]", (err as Error).message);
    return NextResponse.json({ error: "Lecture de la bibliothèque impossible." }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const tracks = parseLibrary(body);
  try {
    const s = await readSetting(LIBRARY_KEY);
    if (!s.available) return NextResponse.json({ error: "La table site_settings est introuvable : la bibliothèque reste sur cet appareil." }, { status: 409, headers: NO_STORE });
    // Garde-fou d'écrasement : l'écran envoie la date de la version qu'il a lue.
    const base = typeof body?.base === "string" ? body.base : null;
    if (base && s.updatedAt && base !== s.updatedAt) return NextResponse.json({ error: "La bibliothèque a changé sur un autre appareil : recharge avant d'enregistrer." }, { status: 409, headers: NO_STORE });
    await writeSetting(LIBRARY_KEY, { tracks });
    const after = await readSetting(LIBRARY_KEY);
    return NextResponse.json({ ok: true, count: tracks.length, updatedAt: after.updatedAt }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/music-library]", (err as Error).message);
    return NextResponse.json({ error: (err as Error).message }, { status: 500, headers: NO_STORE });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../../lib/auth";
import { readSetting, writeSetting } from "../../../../../lib/site-settings";
import { ARCHIVE_KEY, ARCHIVE_TAG, parseArchive } from "../../../../../lib/awards/archive-source";
import { AWARDS_ARCHIVE } from "../../../../../data/awards-archive";
import { MEMBERS_TAG } from "../../../../../lib/members-server";

// Archives officielles des Awards, corrigées depuis l'administration (admin seulement).
// GET : liste active (enregistrée, sinon celle du code) ; PUT : remplace la liste enregistrée ;
// PUT { reset: true } : revient à la liste du code. Aucun vote ni résultat n'est touché.
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const s = await readSetting(ARCHIVE_KEY);
    const saved = Array.isArray(s.value?.entries) ? parseArchive(s.value.entries) : null;
    const custom = !!saved && !saved.errors.length;
    return NextResponse.json({
      available: s.available, custom, updatedAt: custom ? s.updatedAt : null,
      entries: custom ? saved!.entries : AWARDS_ARCHIVE,
      invalid: saved?.errors.length ? saved.errors.slice(0, 5) : [],
    }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/awards/archive]", (err as Error).message);
    return NextResponse.json({ error: "Lecture des archives impossible." }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as { reset?: boolean; entries?: unknown } | null;
  if (!body) return NextResponse.json({ error: "Requête invalide." }, { status: 400, headers: NO_STORE });
  const parsed = body.reset ? null : parseArchive(body.entries);
  if (parsed?.errors.length) return NextResponse.json({ error: parsed.errors[0], errors: parsed.errors.slice(0, 10) }, { status: 400, headers: NO_STORE });
  try {
    const s = await readSetting(ARCHIVE_KEY);
    if (!s.available) return NextResponse.json({ error: "La table site_settings est introuvable : lance d'abord sa migration." }, { status: 409, headers: NO_STORE });
    await writeSetting(ARCHIVE_KEY, parsed ? { entries: parsed.entries } : {});
    revalidateTag(ARCHIVE_TAG, { expire: 0 });
    revalidateTag(MEMBERS_TAG, { expire: 0 });
    return NextResponse.json({ ok: true, custom: !!parsed, entries: parsed?.entries ?? AWARDS_ARCHIVE }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/awards/archive]", (err as Error).message);
    return NextResponse.json({ error: (err as Error).message }, { status: 500, headers: NO_STORE });
  }
}

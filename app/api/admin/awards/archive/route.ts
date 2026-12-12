import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../../lib/auth";
import { readSetting, writeSetting } from "../../../../../lib/site-settings";
import { ARCHIVE_KEY, ARCHIVE_TAG, parseArchive } from "../../../../../lib/awards/archive-source";
import { AWARDS_ARCHIVE, type ArchiveEntry } from "../../../../../data/awards-archive";
import { MEMBERS_TAG } from "../../../../../lib/members-server";

// Archives officielles des Awards, corrigées depuis l'administration (admin seulement).
// GET : liste active (enregistrée, sinon celle du code) ; PUT : remplace la liste enregistrée ;
// PUT { reset: true } : revient à la liste du code ; PUT { restore: true } : rétablit la sauvegarde.
// Chaque écriture garde la liste remplacée en sauvegarde (une seule, la plus récente) et exige
// la version lue (`expected` = updatedAt) : si quelqu'un a enregistré entre-temps, 409 sans rien
// écrire. Aucun vote ni résultat n'est touché.
const NO_STORE = { "Cache-Control": "no-store" };

type Backup = { entries: ArchiveEntry[]; savedAt: string; custom: boolean };
function backupOf(v: Record<string, unknown> | null): Backup | null {
  const b = v?.backup as { entries?: unknown; savedAt?: unknown; custom?: unknown } | undefined;
  if (!b || typeof b.savedAt !== "string") return null;
  if (b.custom === false) return { entries: [...AWARDS_ARCHIVE], savedAt: b.savedAt, custom: false };
  const p = parseArchive(b.entries);
  return p.errors.length ? null : { entries: p.entries, savedAt: b.savedAt, custom: true };
}

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const s = await readSetting(ARCHIVE_KEY);
    const saved = Array.isArray(s.value?.entries) ? parseArchive(s.value.entries) : null;
    const custom = !!saved && !saved.errors.length;
    const b = backupOf(s.value);
    return NextResponse.json({
      available: s.available, custom, updatedAt: custom ? s.updatedAt : null, version: s.updatedAt,
      backup: b ? { savedAt: b.savedAt, count: b.entries.length, custom: b.custom } : null,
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
  const body = (await req.json().catch(() => null)) as { reset?: boolean; restore?: boolean; entries?: unknown; expected?: unknown } | null;
  if (!body) return NextResponse.json({ error: "Requête invalide." }, { status: 400, headers: NO_STORE });
  const parsed = body.reset || body.restore ? null : parseArchive(body.entries);
  if (parsed?.errors.length) return NextResponse.json({ error: parsed.errors[0], errors: parsed.errors.slice(0, 10) }, { status: 400, headers: NO_STORE });
  try {
    const s = await readSetting(ARCHIVE_KEY);
    if (!s.available) return NextResponse.json({ error: "La table site_settings est introuvable : lance d'abord sa migration." }, { status: 409, headers: NO_STORE });
    if (body.expected !== undefined && (body.expected ?? null) !== (s.updatedAt ?? null)) {
      return NextResponse.json({ error: "Les archives ont été modifiées ailleurs depuis ton chargement. Recharge la page avant d'enregistrer (rien n'a été écrit).", conflict: true }, { status: 409, headers: NO_STORE });
    }
    // Liste actuellement active, gardée en sauvegarde avant d'être remplacée.
    const cur = Array.isArray(s.value?.entries) ? parseArchive(s.value!.entries) : null;
    const curCustom = !!cur && !cur.errors.length;
    const backup = { entries: curCustom ? cur!.entries : [], savedAt: new Date().toISOString(), custom: curCustom };
    let next: ArchiveEntry[] | null;
    if (body.restore) {
      const b = backupOf(s.value);
      if (!b) return NextResponse.json({ error: "Aucune sauvegarde à rétablir." }, { status: 404, headers: NO_STORE });
      next = b.custom ? b.entries : null;
    } else next = parsed ? parsed.entries : null;
    await writeSetting(ARCHIVE_KEY, next ? { entries: next, backup } : { backup });
    revalidateTag(ARCHIVE_TAG, { expire: 0 });
    revalidateTag(MEMBERS_TAG, { expire: 0 });
    const after = await readSetting(ARCHIVE_KEY);
    return NextResponse.json({ ok: true, custom: !!next, entries: next ?? AWARDS_ARCHIVE, version: after.updatedAt, backup: { savedAt: backup.savedAt, count: backup.custom ? backup.entries.length : AWARDS_ARCHIVE.length, custom: backup.custom } }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/awards/archive]", (err as Error).message);
    return NextResponse.json({ error: (err as Error).message }, { status: 500, headers: NO_STORE });
  }
}

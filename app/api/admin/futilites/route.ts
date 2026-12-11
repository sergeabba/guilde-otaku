import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { readSetting, writeSetting } from "../../../../lib/site-settings";
import { sanitizeFutilites, DEFAULT_FUTILITES } from "../../../../lib/atelier-salles";

// Exposition des Futilités : œuvres à l'affiche et salles composées (réglage `futilites`).
export const dynamic = "force-dynamic";
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const s = await readSetting("futilites");
    return NextResponse.json({ available: s.available, updatedAt: s.updatedAt, config: s.value ? sanitizeFutilites(s.value) : DEFAULT_FUTILITES });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 500); }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  let body: unknown;
  try { body = await req.json(); } catch { return fail("Requête illisible."); }
  const config = sanitizeFutilites((body as { config?: unknown })?.config);
  try {
    await writeSetting("futilites", config as unknown as Record<string, unknown>);
    try { revalidatePath("/atelier"); } catch { /* hors requête */ }
    return NextResponse.json({ ok: true, config });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 500); }
}

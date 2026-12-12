import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMembers } from "../../../../lib/members-server";
import { BONDS_TAG, listBonds, writeBondsDoc } from "../../../../lib/bonds/server";
import { parseBondsDoc, parseGroup } from "../../../../lib/bonds/model";
import { SETTINGS_MISSING } from "../../../../lib/site-settings";

// Kizuna (admin) : réglages des cartes, groupes et types personnalisés, enregistrés dans
// site_settings (clé « kizuna-cards »). Aucune migration. Les relations à deux restent dans
// member_relations (/api/admin/relations) : cette route ne crée aucune relation.
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const members = await getPublicMembers();
    const r = await listBonds({ publicOnly: false, members, affinityLimit: 40 });
    return NextResponse.json({ available: r.available, bonds: r.bonds, doc: r.doc, updatedAt: r.updatedAt }, { headers: NO_STORE });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 502); }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const body = await req.json().catch(() => null) as { doc?: unknown; expected?: unknown } | null;
  if (!body?.doc || typeof body.doc !== "object") return fail("Document manquant.");
  const known = new Set((await getPublicMembers()).map((m) => m.id));
  // Chaque groupe est revalidé : un groupe refusé bloque l'enregistrement avec la raison exacte.
  const rawGroups = Array.isArray((body.doc as { groups?: unknown }).groups) ? (body.doc as { groups: unknown[] }).groups : [];
  for (const g of rawGroups) {
    const r = parseGroup(g, known);
    if (r.error) return fail(`${typeof (g as { name?: unknown })?.name === "string" ? `${(g as { name: string }).name} : ` : ""}${r.error}`);
  }
  const doc = parseBondsDoc(body.doc, known);
  const now = new Date().toISOString();
  for (const d of Object.values(doc.designs)) d.updatedAt ??= now;
  try {
    const r = await writeBondsDoc(doc, typeof body.expected === "string" ? body.expected : null);
    if (!r.ok) return fail(r.error, 409);
    try { revalidateTag(BONDS_TAG, { expire: 0 }); revalidatePath("/liens"); revalidatePath("/membres/[id]", "page"); } catch { /* hors requête */ }
    return NextResponse.json({ doc, updatedAt: r.updatedAt }, { headers: NO_STORE });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erreur";
    return fail(msg, msg === SETTINGS_MISSING ? 503 : 502);
  }
}

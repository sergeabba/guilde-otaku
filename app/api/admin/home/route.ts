import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMembers } from "../../../../lib/members-server";
import { HomeInputError, parseEventInput, parsePlanInput } from "../../../../lib/home/events";
import { HOME_TAG, deleteEvent, deletePlan, readHome, saveEvent, savePlan } from "../../../../lib/home/store";

// Gestionnaire de l'accueil (admin) : événements à la une et programmation des mises à l'honneur.
export const dynamic = "force-dynamic";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const idOf = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try { return NextResponse.json(await readHome()); } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 500); }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail("Requête illisible."); }
  if (!b || typeof b !== "object") return fail("Requête illisible.");
  try {
    let result: unknown = null;
    switch (b.op) {
      case "event.save": result = await saveEvent(idOf(b.id), parseEventInput(b)); break;
      case "event.delete": { const id = idOf(b.id); if (!id) return fail("Événement inconnu."); await deleteEvent(id); break; }
      case "plan.save": {
        const known = new Set((await getPublicMembers()).map((m) => m.id));
        result = await savePlan(idOf(b.id), parsePlanInput(b, known)); break;
      }
      case "plan.delete": { const id = idOf(b.id); if (!id) return fail("Programmation inconnue."); await deletePlan(id); break; }
      default: return fail("Opération inconnue.");
    }
    try { revalidateTag(HOME_TAG, { expire: 0 }); revalidatePath("/"); revalidatePath("/a-l-honneur"); } catch { /* hors requête */ }
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return fail(e instanceof HomeInputError ? e.message : e instanceof Error ? e.message : "Erreur", e instanceof HomeInputError ? 400 : 500);
  }
}

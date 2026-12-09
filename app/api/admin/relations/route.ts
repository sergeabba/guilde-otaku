import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { getServiceClient, SERVICE_KEY_MISSING } from "../../../../lib/supabase-admin";
import { getPublicMembers } from "../../../../lib/members-server";
import { listRelations, missingRelationsTable, RELATIONS_MISSING } from "../../../../lib/relations";
import { validateRelation } from "../../../../lib/relations-logic";

// Liens de la Guilde (admin) : chaque relation est saisie à la main, jamais déduite.
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: NO_STORE });
const dbError = (e: { code?: string; message?: string }) =>
  fail(missingRelationsTable(e) ? RELATIONS_MISSING : /member_relations_pair_kind|duplicate key/i.test(e.message ?? "") ? "Ces deux membres ont déjà une relation de ce type." : e.message ?? "Erreur", missingRelationsTable(e) ? 503 : 400);
const knownIds = async () => new Set((await getPublicMembers()).map((m) => m.id));
const refresh = () => { revalidatePath("/liens"); };

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const { available, relations } = await listRelations(false);
    return NextResponse.json({ available, relations, ...(available ? {} : { error: RELATIONS_MISSING }) }, { headers: NO_STORE });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 502); }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const db = getServiceClient(); if (!db) return fail(SERVICE_KEY_MISSING, 503);
  const v = validateRelation((await req.json().catch(() => null)) ?? {}, await knownIds());
  if ("error" in v) return fail(v.error);
  const { data, error } = await db.from("member_relations").insert(v.row).select("*");
  if (error) return dbError(error);
  refresh();
  return NextResponse.json({ relation: (data ?? [])[0] }, { headers: NO_STORE });
}

export async function PATCH(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const db = getServiceClient(); if (!db) return fail(SERVICE_KEY_MISSING, 503);
  const body = (await req.json().catch(() => null)) ?? {};
  const id = Number(body.id);
  if (!Number.isInteger(id)) return fail("Relation inconnue.");
  const v = validateRelation(body, await knownIds());
  if ("error" in v) return fail(v.error);
  const { data, error } = await db.from("member_relations").update({ ...v.row, updated_at: new Date().toISOString() }).eq("id", id).select("*");
  if (error) return dbError(error);
  if (!data?.length) return fail("Relation inconnue.", 404);
  refresh();
  return NextResponse.json({ relation: data[0] }, { headers: NO_STORE });
}

export async function DELETE(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const db = getServiceClient(); if (!db) return fail(SERVICE_KEY_MISSING, 503);
  const id = Number((await req.json().catch(() => null))?.id);
  if (!Number.isInteger(id)) return fail("Relation inconnue.");
  const { error } = await db.from("member_relations").delete().eq("id", id);
  if (error) return dbError(error);
  refresh();
  return NextResponse.json({ deleted: true }, { headers: NO_STORE });
}

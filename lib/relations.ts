// Liens de la Guilde : lecture et écriture de la table member_relations
// (scripts/migrations/2026-12-07_member_relations.sql). Module serveur.
import { getServiceClient } from "./supabase-admin";
import type { MemberRelation } from "./relations-logic";

export const RELATIONS_MISSING = "Liens pas encore activés : lance la migration 2026-12-07_member_relations.sql dans Supabase (après relecture).";
export const missingRelationsTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || (/member_relations/.test(e.message ?? "") && /exist|schema cache/i.test(e.message ?? "")));

/** Toutes les relations (admin) ou seulement celles publiées (site). */
export async function listRelations(publishedOnly: boolean): Promise<{ available: boolean; relations: MemberRelation[] }> {
  const db = getServiceClient();
  if (!db) return { available: false, relations: [] };
  let q = db.from("member_relations").select("*").order("position", { ascending: true }).order("id", { ascending: true }).limit(400);
  if (publishedOnly) q = q.eq("status", "published").eq("consent_a", true).eq("consent_b", true);
  const { data, error } = await q;
  if (error) { if (missingRelationsTable(error)) return { available: false, relations: [] }; throw new Error(error.message); }
  return { available: true, relations: (data ?? []) as MemberRelation[] };
}

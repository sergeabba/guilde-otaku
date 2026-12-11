// Réglages du site (table site_settings, scripts/migrations/2026-12-11_site_settings.sql).
// Serveur seulement (clé service_role). Sans la table, la lecture renvoie null et le site
// applique ses réglages par défaut ; l'écriture échoue avec un message clair.
import { getServiceClient } from "./supabase-admin";

export const SETTINGS_MISSING = "La table des réglages n'existe pas encore (migration 2026-12-11_site_settings.sql à lancer).";
const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || (/site_settings/.test(e.message ?? "") && /exist|schema cache/i.test(e.message ?? "")));

export async function readSetting(key: string): Promise<{ available: boolean; value: Record<string, unknown> | null; updatedAt: string | null }> {
  const db = getServiceClient();
  if (!db) return { available: false, value: null, updatedAt: null };
  const { data, error } = await db.from("site_settings").select("value, updated_at").eq("key", key).maybeSingle();
  if (error) { if (missing(error)) return { available: false, value: null, updatedAt: null }; throw new Error(error.message); }
  return { available: true, value: (data?.value as Record<string, unknown>) ?? null, updatedAt: (data?.updated_at as string) ?? null };
}

export async function writeSetting(key: string, value: Record<string, unknown>): Promise<void> {
  const db = getServiceClient();
  if (!db) throw new Error("Base non configurée sur le serveur (SUPABASE_SERVICE_ROLE_KEY).");
  const { error } = await db.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw new Error(missing(error) ? SETTINGS_MISSING : error.message);
}

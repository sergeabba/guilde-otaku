// Accueil : lecture et écriture des événements et des mises à l'honneur (serveur seulement,
// clé service_role). Tant que la migration 2026-12-10_home_events.sql n'est pas lancée, la
// lecture renvoie l'événement intégré au code et aucune programmation.
import { unstable_cache } from "next/cache";
import { getServiceClient } from "../supabase-admin";
import { BUILTIN_EVENTS, HomeInputError, activeEvent, type HomeEvent, type SpotlightPlan } from "./events";

export const HOME_TAG = "home-events";

type Row = Record<string, unknown>;
const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || (/home_(events|spotlights)/.test(e.message ?? "") && /exist|schema cache/i.test(e.message ?? "")));

const toEvent = (r: Row): HomeEvent => ({
  id: Number(r.id), slug: String(r.slug), kind: r.kind === "awards" ? "awards" : "custom", title: String(r.title), kicker: String(r.kicker ?? ""),
  body: String(r.body ?? ""), imageUrl: (r.image_url as string) ?? null, accent: String(r.accent ?? "#d7332b"),
  buttons: Array.isArray(r.buttons) ? (r.buttons as HomeEvent["buttons"]) : [], startsAt: new Date(String(r.starts_at)).toISOString(),
  endsAt: new Date(String(r.ends_at)).toISOString(), enabled: r.enabled !== false, priority: Number(r.priority ?? 0), inNav: r.in_nav !== false,
});
const fromEvent = (e: Omit<HomeEvent, "id">): Row => ({
  slug: e.slug, kind: e.kind, title: e.title, kicker: e.kicker, body: e.body, image_url: e.imageUrl, accent: e.accent, buttons: e.buttons,
  starts_at: e.startsAt, ends_at: e.endsAt, enabled: e.enabled, priority: e.priority, in_nav: e.inNav, updated_at: new Date().toISOString(),
});
const toPlan = (r: Row): SpotlightPlan => ({
  id: Number(r.id), memberId: Number(r.member_id), startsOn: String(r.starts_on).slice(0, 10), endsOn: String(r.ends_on).slice(0, 10),
  headline: String(r.headline ?? ""), note: String(r.note ?? ""),
});

export interface HomeData { available: boolean; events: HomeEvent[]; plans: SpotlightPlan[] }

/** Lecture brute (admin et cache public). `available` : les tables existent. */
export async function readHome(): Promise<HomeData> {
  const db = getServiceClient();
  if (!db) return { available: false, events: [...BUILTIN_EVENTS], plans: [] };
  const [ev, pl] = await Promise.all([
    db.from("home_events").select("*").order("starts_at", { ascending: false }),
    db.from("home_spotlights").select("*").order("starts_on", { ascending: false }).limit(200),
  ]);
  if (ev.error) {
    if (missing(ev.error)) return { available: false, events: [...BUILTIN_EVENTS], plans: [] };
    throw new Error(ev.error.message);
  }
  const plans = pl.error ? [] : (pl.data ?? []).map(toPlan);
  return { available: true, events: (ev.data ?? []).map(toEvent), plans };
}

/** Version publique mise en cache 5 minutes (invalidée à chaque enregistrement admin). */
export const publicHome = unstable_cache(
  async (): Promise<HomeData> => { try { return await readHome(); } catch { return { available: false, events: [...BUILTIN_EVENTS], plans: [] }; } },
  ["home-events-v1"], { revalidate: 300, tags: [HOME_TAG] },
);

/** Événement en cours pour la navigation (titre, lien, couleur), ou null. */
export async function navEvent(now = Date.now()): Promise<{ title: string; href: string; accent: string; kind: HomeEvent["kind"] } | null> {
  const e = activeEvent((await publicHome()).events, now);
  if (!e || !e.inNav) return null;
  const year = /\b20\d{2}\b/.exec(e.title)?.[0];
  return { title: e.kind === "awards" ? `Awards${year ? ` ${year}` : ""}` : e.title, href: e.kind === "awards" ? "/awards" : (e.buttons[0]?.href ?? "/"), accent: e.accent, kind: e.kind };
}

// ── Écritures (routes admin) ─────────────────────────────────────────────────
function db() {
  const c = getServiceClient();
  if (!c) throw new HomeInputError("Base non configurée sur le serveur (SUPABASE_SERVICE_ROLE_KEY).");
  return c;
}
function check(r: { error: { code?: string; message?: string } | null }) {
  if (r.error) throw new HomeInputError(missing(r.error) ? "Les tables de l'accueil n'existent pas encore (migration 2026-12-10_home_events.sql à lancer)." : r.error.code === "23505" ? "Cet identifiant est déjà utilisé." : r.error.message ?? "Erreur");
}

export async function saveEvent(id: number | null, e: Omit<HomeEvent, "id">): Promise<number> {
  if (id) {
    const r = await db().from("home_events").update(fromEvent(e)).eq("id", id).select("id").single();
    check(r); return Number((r.data as Row).id);
  }
  const r = await db().from("home_events").insert(fromEvent(e)).select("id").single();
  check(r); return Number((r.data as Row).id);
}
export async function deleteEvent(id: number) { check(await db().from("home_events").delete().eq("id", id)); }

export async function savePlan(id: number | null, p: Omit<SpotlightPlan, "id">): Promise<number> {
  const row = { member_id: p.memberId, starts_on: p.startsOn, ends_on: p.endsOn, headline: p.headline, note: p.note };
  const r = id ? await db().from("home_spotlights").update(row).eq("id", id).select("id").single() : await db().from("home_spotlights").insert(row).select("id").single();
  check(r); return Number((r.data as Row).id);
}
export async function deletePlan(id: number) { check(await db().from("home_spotlights").delete().eq("id", id)); }

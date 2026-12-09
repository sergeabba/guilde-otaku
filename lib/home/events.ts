// Accueil : événement à la une et Otaku mis à l'honneur. Logique pure (aucun accès réseau),
// testée dans tests/home-events.test.ts. Tout part des données réelles et de la date.

export type HomeEventKind = "awards" | "custom";
export interface HomeButton { label: string; href: string }
export interface HomeEvent {
  id: number | null;
  slug: string;
  kind: HomeEventKind;
  title: string;
  kicker: string;
  body: string;
  imageUrl: string | null;
  accent: string;
  buttons: HomeButton[];
  startsAt: string;
  endsAt: string;
  enabled: boolean;
  priority: number;
  inNav: boolean;
}

/**
 * Événement intégré au code : utilisé seulement tant que la table home_events n'existe pas
 * (migration 2026-12-10_home_events.sql non lancée). Ensuite, seule la table compte.
 */
export const BUILTIN_EVENTS: readonly HomeEvent[] = [{
  id: null, slug: "awards-2026", kind: "awards",
  title: "Guilde Otaku Awards 2026", kicker: "Décembre, le mois des Awards",
  body: "Les catégories de l'édition 2026 sont annoncées. Les nominations et l'ouverture des votes suivront.",
  imageUrl: null, accent: "#d7332b",
  buttons: [{ label: "Découvrir les catégories", href: "/awards#categories" }, { label: "Hall of Fame", href: "/awards#hall" }],
  // 1er décembre 2026 00:00 à Paris (UTC+1) jusqu'au 1er janvier 2027 00:00 à Paris.
  startsAt: "2026-11-30T23:00:00.000Z", endsAt: "2026-12-31T23:00:00.000Z",
  enabled: true, priority: 100, inNav: true,
}];

/** Événement à la une à l'instant donné : activé, dans sa plage, priorité la plus haute. */
export function activeEvent(events: readonly HomeEvent[], now = Date.now()): HomeEvent | null {
  const live = events.filter((e) => e.enabled && Date.parse(e.startsAt) <= now && now < Date.parse(e.endsAt));
  live.sort((a, b) => b.priority - a.priority || Date.parse(b.startsAt) - Date.parse(a.startsAt));
  return live[0] ?? null;
}

export type EventState = "live" | "scheduled" | "past" | "off";
export function eventState(e: HomeEvent, now = Date.now()): EventState {
  if (!e.enabled) return "off";
  if (now < Date.parse(e.startsAt)) return "scheduled";
  if (now >= Date.parse(e.endsAt)) return "past";
  return "live";
}

// ── Validation (administration) ──────────────────────────────────────────────
const SLUG = /^[a-z0-9-]{2,60}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const URL_OK = /^(https:\/\/|\/)[^\s]{1,400}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export class HomeInputError extends Error {}

/** Lien de bouton : chemin interne (« /awards ») ou adresse https. Jamais javascript:, data:, //hôte. */
export function safeHref(v: unknown): string | null {
  const s = str(v, 400);
  if (!s || s.startsWith("//")) return null;
  return URL_OK.test(s) ? s : null;
}

export function parseEventInput(b: Record<string, unknown>): Omit<HomeEvent, "id"> {
  const title = str(b.title, 90);
  if (title.length < 2) throw new HomeInputError("Le titre est obligatoire.");
  const slug = str(b.slug, 60).toLowerCase() || slugify(title);
  if (!SLUG.test(slug)) throw new HomeInputError("Identifiant invalide (lettres, chiffres et tirets).");
  const startsAt = isoOrNull(b.startsAt), endsAt = isoOrNull(b.endsAt);
  if (!startsAt || !endsAt) throw new HomeInputError("Les dates de début et de fin sont obligatoires.");
  if (Date.parse(startsAt) >= Date.parse(endsAt)) throw new HomeInputError("La fin doit suivre le début.");
  const imageUrl = str(b.imageUrl, 400) || null;
  if (imageUrl && (!URL_OK.test(imageUrl) || imageUrl.startsWith("//"))) throw new HomeInputError("Visuel : adresse https ou chemin du site attendu.");
  const accent = str(b.accent, 7) || "#d7332b";
  if (!COLOR.test(accent)) throw new HomeInputError("Couleur au format #RRGGBB attendue.");
  const raw = Array.isArray(b.buttons) ? b.buttons : [];
  const buttons: HomeButton[] = [];
  for (const x of raw.slice(0, 3)) {
    const o = (x ?? {}) as Record<string, unknown>;
    const label = str(o.label, 40), href = safeHref(o.href);
    if (!label && !o.href) continue;
    if (!label || !href) throw new HomeInputError("Chaque bouton a besoin d'un texte et d'un lien (/page ou https://).");
    buttons.push({ label, href });
  }
  const priority = Number(b.priority);
  return {
    slug, kind: b.kind === "awards" ? "awards" : "custom", title, kicker: str(b.kicker, 80), body: str(b.body, 600),
    imageUrl, accent, buttons, startsAt, endsAt, enabled: b.enabled !== false, inNav: b.inNav !== false,
    priority: Number.isInteger(priority) ? Math.max(-1000, Math.min(1000, priority)) : 0,
  };
}

function isoOrNull(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

// ── Otaku mis à l'honneur ────────────────────────────────────────────────────
export interface SpotlightPlan { id: number; memberId: number; startsOn: string; endsOn: string; headline: string; note: string }
export interface SpotlightMember { id: number; birthday: string; bio: string; animeChar: string; photo: string }
export type SpotlightReason = "programme" | "anniversaire" | "tirage";
export interface Spotlight {
  memberId: number;
  startsOn: string; // AAAA-MM-JJ (heure de Paris)
  endsOn: string;
  reason: SpotlightReason;
  headline: string;
  note: string;
  /** Jour de l'anniversaire fêté (édition anniversaire). */
  birthday?: string;
  week: number;
  year: number;
}

const MONTHS: Record<string, number> = {
  janvier: 1, février: 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7,
  août: 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12, decembre: 12,
};
export function birthdayParts(s: string): { day: number; month: number } | null {
  const [d, m] = (s ?? "").trim().toLowerCase().split(/\s+/);
  const day = parseInt(d, 10), month = MONTHS[m];
  return day >= 1 && day <= 31 && month ? { day, month } : null;
}

/** Jour civil à Paris, au format AAAA-MM-JJ. */
export function parisDay(at: Date | number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
const dayToUtc = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const utcToDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => utcToDay(dayToUtc(s) + n * 86_400_000);

/** Semaine ISO du jour donné : numéro, année ISO, lundi et dimanche. */
export function isoWeekOf(day: string): { week: number; year: number; monday: string; sunday: string } {
  const t = dayToUtc(day);
  const dow = new Date(t).getUTCDay() || 7;
  const monday = utcToDay(t - (dow - 1) * 86_400_000);
  const thursday = new Date(t + (4 - dow) * 86_400_000);
  const year = thursday.getUTCFullYear();
  const week = Math.ceil(((thursday.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return { week, year, monday, sunday: addDays(monday, 6) };
}

/** Anniversaire d'un membre tombant entre lundi et dimanche (passage d'année compris). */
export function birthdayInWeek(birthday: string, monday: string): string | null {
  const p = birthdayParts(birthday);
  if (!p) return null;
  const sunday = addDays(monday, 6);
  for (const y of new Set([Number(monday.slice(0, 4)), Number(sunday.slice(0, 4))])) {
    // 29 février : fêté le 28 les années non bissextiles.
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const day = p.month === 2 && p.day === 29 && !leap ? 28 : p.day;
    const s = `${y}-${String(p.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (s >= monday && s <= sunday) return s;
  }
  return null;
}

/**
 * L'Otaku mis à l'honneur pour un jour donné :
 * 1. une programmation de l'administration qui couvre ce jour (la plus récente) ;
 * 2. sinon un membre dont l'anniversaire tombe dans la semaine ;
 * 3. sinon un tirage stable pour la semaine parmi les fiches complètes (portrait et biographie).
 */
export function spotlightFor(day: string, members: readonly SpotlightMember[], plans: readonly SpotlightPlan[] = []): Spotlight | null {
  const known = new Set(members.map((m) => m.id));
  const { week, year, monday, sunday } = isoWeekOf(day);
  const plan = plans.filter((p) => known.has(p.memberId) && p.startsOn <= day && day <= p.endsOn).sort((a, b) => b.startsOn.localeCompare(a.startsOn) || b.id - a.id)[0];
  if (plan) return { memberId: plan.memberId, startsOn: plan.startsOn, endsOn: plan.endsOn, reason: "programme", headline: plan.headline, note: plan.note, week, year };
  const withFace = members.filter((m) => m.animeChar || m.photo);
  const fete = withFace.map((m) => ({ m, d: birthdayInWeek(m.birthday, monday) })).filter((x): x is { m: SpotlightMember; d: string } => !!x.d)
    .sort((a, b) => a.d.localeCompare(b.d) || a.m.id - b.m.id);
  if (fete.length) return { memberId: fete[0].m.id, startsOn: monday, endsOn: sunday, reason: "anniversaire", headline: "", note: "", birthday: fete[0].d, week, year };
  const pool = withFace.filter((m) => m.bio?.trim()).sort((a, b) => a.id - b.id);
  if (!pool.length) return null;
  const m = pool[(week * 31 + year * 7) % pool.length];
  return { memberId: m.id, startsOn: monday, endsOn: sunday, reason: "tirage", headline: "", note: "", week, year };
}

/** Les semaines précédentes, reconstituées avec la même règle (programmations comprises). */
/** Lundi de la semaine où la rubrique est apparue : avant, aucun tirage n'a été affiché,
 *  l'archive ne les invente donc pas (seules les programmations réelles comptent). */
export const SPOTLIGHT_SINCE = "2026-12-07";

export function spotlightArchive(today: string, members: readonly SpotlightMember[], plans: readonly SpotlightPlan[] = [], weeks = 12, since = SPOTLIGHT_SINCE): Spotlight[] {
  const out: Spotlight[] = [];
  const seen = new Set<string>();
  for (let k = 1; k <= weeks; k++) {
    const s = spotlightFor(addDays(today, -7 * k), members, plans);
    if (!s) continue;
    const key = `${s.memberId}:${s.startsOn}`;
    if (seen.has(key) || s.endsOn >= today) continue;
    if (s.reason !== "programme" && s.startsOn < since) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function parsePlanInput(b: Record<string, unknown>, known: ReadonlySet<number>): Omit<SpotlightPlan, "id"> {
  const memberId = Number(b.memberId);
  if (!Number.isInteger(memberId) || !known.has(memberId)) throw new HomeInputError("Choisis un membre de la Guilde.");
  const startsOn = str(b.startsOn, 10), endsOn = str(b.endsOn, 10) || startsOn;
  if (!DAY.test(startsOn) || !DAY.test(endsOn) || !Number.isFinite(dayToUtc(startsOn)) || !Number.isFinite(dayToUtc(endsOn))) throw new HomeInputError("Dates au format jour attendues.");
  if (startsOn > endsOn) throw new HomeInputError("La fin doit suivre le début.");
  return { memberId, startsOn, endsOn, headline: str(b.headline, 90), note: str(b.note, 400) };
}
